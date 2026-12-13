//! Automatische Backups: packt `inhalte/` und `fortschritt/` (ohne Audio, ohne Material) in ein ZIP
//! ausserhalb von LernApp (`<AppData>/backups/amky-JJJJ-MM-TT-HHMM.zip`), rotiert auf 14 und stellt
//! nach einem automatischen Sicherheits-Backup sauber wieder her.

use std::fs;
use std::io::{self, ErrorKind};
use std::path::{Component, Path, PathBuf};

use tauri::{AppHandle, Manager};

use crate::storage;

pub const BACKUP_KEEP_COUNT: usize = 14;

/// Dateiname und Grösse in Bytes
pub type BackupInfo = (String, u64);

/// Anzahl wiederhergestellter Dateien und Name des vorher angelegten Sicherheits-Backups
pub type RestoreResult = (usize, String);

/// Backup-Ordner im App-Datenordner (ausserhalb von LernApp, damit Syncthing Backups nicht kopiert).
fn backup_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = match std::env::var_os("AMKY_CONFIG_DIR") {
        Some(custom) if !custom.is_empty() => PathBuf::from(custom),
        _ => app.path().app_data_dir().map_err(|e| e.to_string())?,
    };
    let dir = base.join("backups");
    fs::create_dir_all(&dir).map_err(|e| format!("{}: {e}", dir.display()))?;
    Ok(dir)
}

/// Gibt den Backup-Ordner und alle vorhandenen `amky-*.zip`-Backups (neueste zuerst) zurück.
#[tauri::command]
pub fn list_backups(app: AppHandle) -> Result<(String, Vec<BackupInfo>), String> {
    let dir = backup_dir(&app)?;
    let list = list_backup_entries(&dir).map_err(|e| format!("{}: {e}", dir.display()))?;
    Ok((dir.display().to_string(), list))
}

/// Erstellt ein Backup von `inhalte/` und `fortschritt/` und rotiert auf die letzten 14.
#[tauri::command]
pub fn create_backup(app: AppHandle, name: String) -> Result<BackupInfo, String> {
    let data = storage::configured_dir(&app)?;
    let dir = backup_dir(&app)?;
    create_backup_in(&data, &dir, &name, BACKUP_KEEP_COUNT)
}

/// Sichert zuerst den aktuellen Stand unter `safety_name` und stellt dann `name` wieder her.
#[tauri::command]
pub fn restore_backup(
    app: AppHandle,
    name: String,
    safety_name: String,
) -> Result<RestoreResult, String> {
    let data = storage::configured_dir(&app)?;
    let dir = backup_dir(&app)?;
    restore_backup_in(&data, &dir, &name, &safety_name, BACKUP_KEEP_COUNT)
}

/// Erlaubt nur exakte Backup-Dateinamen: `amky-JJJJ-MM-TT-HHMM.zip` (optional `-SS`).
pub fn is_backup_filename(name: &str) -> bool {
    let Some(stem) = name.strip_prefix("amky-").and_then(|s| s.strip_suffix(".zip")) else {
        return false;
    };
    let bytes = stem.as_bytes();
    let base_ok = bytes.len() >= 15
        && bytes[0..4].iter().all(u8::is_ascii_digit)
        && bytes[4] == b'-'
        && bytes[5..7].iter().all(u8::is_ascii_digit)
        && bytes[7] == b'-'
        && bytes[8..10].iter().all(u8::is_ascii_digit)
        && bytes[10] == b'-'
        && bytes[11..15].iter().all(u8::is_ascii_digit);
    if !base_ok {
        return false;
    }
    bytes.len() == 15
        || (bytes.len() == 18
            && bytes[15] == b'-'
            && bytes[16..18].iter().all(u8::is_ascii_digit))
}

/// Listet alle gültigen `amky-*.zip`-Dateien im Backup-Ordner, neueste zuerst.
pub fn list_backup_entries(backup_dir: &Path) -> io::Result<Vec<BackupInfo>> {
    if !backup_dir.exists() {
        return Ok(Vec::new());
    }
    let mut entries = Vec::new();
    for entry in fs::read_dir(backup_dir)? {
        let entry = entry?;
        if !entry.file_type()?.is_file() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        if is_backup_filename(&name) {
            let size = entry.metadata()?.len();
            entries.push((name, size));
        }
    }
    entries.sort_by(|a, b| b.0.cmp(&a.0));
    Ok(entries)
}

pub fn create_backup_in(
    data_dir: &Path,
    backup_dir: &Path,
    file_name: &str,
    keep: usize,
) -> Result<BackupInfo, String> {
    if !is_backup_filename(file_name) {
        return Err(format!("{file_name}: ungültiger Backup-Dateiname"));
    }
    fs::create_dir_all(backup_dir).map_err(|e| format!("{}: {e}", backup_dir.display()))?;

    let mut files: Vec<(String, Vec<u8>)> = Vec::new();
    let inhalte = data_dir.join("inhalte");
    if inhalte.is_dir() {
        collect_json_files(&inhalte, &inhalte, "inhalte", true, &mut files)
            .map_err(|e| format!("{}: {e}", inhalte.display()))?;
    }
    let fortschritt = data_dir.join("fortschritt");
    if fortschritt.is_dir() {
        collect_json_files(&fortschritt, &fortschritt, "fortschritt", false, &mut files)
            .map_err(|e| format!("{}: {e}", fortschritt.display()))?;
    }
    files.sort_by(|a, b| a.0.cmp(&b.0));

    let zip_bytes = write_zip_entries(&files)?;
    let target = backup_dir.join(file_name);
    let temp = backup_dir.join(format!("{file_name}.tmp"));
    fs::write(&temp, &zip_bytes)
        .and_then(|()| fs::rename(&temp, &target))
        .map_err(|e| {
            let _ = fs::remove_file(&temp);
            format!("{}: {e}", target.display())
        })?;

    rotate_backups(backup_dir, keep).map_err(|e| format!("{}: {e}", backup_dir.display()))?;
    Ok((file_name.to_string(), zip_bytes.len() as u64))
}

/// Behält die `keep` neuesten `amky-*.zip`-Dateien und löscht nur ältere Dateien dieses exakten Musters.
pub fn rotate_backups(backup_dir: &Path, keep: usize) -> io::Result<Vec<String>> {
    let mut entries = list_backup_entries(backup_dir)?;
    // list_backup_entries ist neueste zuerst; alles ab Index `keep` wird gelöscht.
    if entries.len() <= keep {
        return Ok(Vec::new());
    }
    let doomed = entries.split_off(keep);
    let mut deleted = Vec::new();
    for (name, _) in doomed {
        if is_backup_filename(&name) {
            let full = backup_dir.join(&name);
            match fs::remove_file(&full) {
                Ok(()) => deleted.push(name),
                Err(e) if e.kind() == ErrorKind::NotFound => {}
                Err(e) => return Err(e),
            }
        }
    }
    Ok(deleted)
}

pub fn restore_backup_in(
    data_dir: &Path,
    backup_dir: &Path,
    target_name: &str,
    safety_name: &str,
    keep: usize,
) -> Result<RestoreResult, String> {
    if !is_backup_filename(target_name) {
        return Err(format!("{target_name}: ungültiger Backup-Dateiname"));
    }
    if !is_backup_filename(safety_name) {
        return Err(format!("{safety_name}: ungültiger Name für Sicherheits-Backup"));
    }

    // 1. Ziel-Backup vollständig lesen und prüfen, bevor irgendetwas geändert wird.
    let target_path = backup_dir.join(target_name);
    let archive_bytes =
        fs::read(&target_path).map_err(|e| format!("{}: {e}", target_path.display()))?;
    let entries = read_zip_entries(&archive_bytes)?;
    for (rel, _) in &entries {
        if !is_safe_restore_path(rel) {
            return Err(format!("Ungültiger Eintrag im Backup: {rel}"));
        }
    }

    // 2. Vor dem Wiederherstellen automatisch ein Backup des aktuellen Stands anlegen.
    let (saved_safety, _) = create_backup_in(data_dir, backup_dir, safety_name, keep)?;

    // 3. Alte JSON-Dateien in inhalte/ und fortschritt/ entfernen (Audio, Bilder, Material, .stversions bleiben unberührt).
    let inhalte = data_dir.join("inhalte");
    let fortschritt = data_dir.join("fortschritt");
    fs::create_dir_all(&inhalte).map_err(|e| format!("{}: {e}", inhalte.display()))?;
    fs::create_dir_all(&fortschritt).map_err(|e| format!("{}: {e}", fortschritt.display()))?;
    clear_json_files(&inhalte, &inhalte, true)
        .map_err(|e| format!("{}: {e}", inhalte.display()))?;
    clear_json_files(&fortschritt, &fortschritt, false)
        .map_err(|e| format!("{}: {e}", fortschritt.display()))?;

    // 4. Dateien aus dem geprüften Backup atomar zurückschreiben.
    for (rel, bytes) in &entries {
        let dest = data_dir.join(rel);
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("{}: {e}", parent.display()))?;
        }
        let temp = dest.with_extension("tmp");
        fs::write(&temp, bytes)
            .and_then(|()| fs::rename(&temp, &dest))
            .map_err(|e| {
                let _ = fs::remove_file(&temp);
                format!("{}: {e}", dest.display())
            })?;
    }

    Ok((entries.len(), saved_safety))
}

fn is_safe_restore_path(path: &str) -> bool {
    if path.is_empty() || path.contains('\\') || path.starts_with('/') {
        return false;
    }
    let rel = Path::new(path);
    if !rel.extension().is_some_and(|e| e.eq_ignore_ascii_case("json")) {
        return false;
    }
    let parts: Vec<_> = rel.components().collect();
    if parts.len() < 2 {
        return false;
    }
    let first_ok = matches!(
        parts[0],
        Component::Normal(name) if name == "inhalte" || name == "fortschritt"
    );
    if !first_ok {
        return false;
    }
    if matches!(parts[0], Component::Normal(name) if name == "fortschritt") && parts.len() != 2 {
        return false;
    }
    parts.iter().all(|part| matches!(part, Component::Normal(name) if *name != ".stversions"))
}

fn collect_json_files(
    root: &Path,
    dir: &Path,
    prefix: &str,
    recursive: bool,
    out: &mut Vec<(String, Vec<u8>)>,
) -> io::Result<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        let file_type = entry.file_type()?;
        if file_type.is_dir() {
            if recursive && name != ".stversions" {
                collect_json_files(root, &path, prefix, true, out)?;
            }
        } else if file_type.is_file()
            && path.extension().is_some_and(|e| e.eq_ignore_ascii_case("json"))
        {
            let rel = path
                .strip_prefix(root)
                .unwrap_or(&path)
                .to_string_lossy()
                .replace('\\', "/");
            let bytes = fs::read(&path)?;
            out.push((format!("{prefix}/{rel}"), bytes));
        }
    }
    Ok(())
}

fn clear_json_files(root: &Path, dir: &Path, recursive: bool) -> io::Result<()> {
    if !dir.exists() {
        return Ok(());
    }
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        let file_type = entry.file_type()?;
        if file_type.is_dir() {
            if recursive && name != ".stversions" {
                clear_json_files(root, &path, true)?;
                let _ = fs::remove_dir(&path); // entfernt nur leere Unterordner
            }
        } else if file_type.is_file()
            && path.extension().is_some_and(|e| e.eq_ignore_ascii_case("json"))
        {
            fs::remove_file(&path)?;
        }
    }
    Ok(())
}

// --- Minimales Standard-ZIP (Store Methode 0, IEEE CRC-32, UTF-8-Flag) ohne externe Crates ---

fn crc32(data: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for &byte in data {
        crc ^= u32::from(byte);
        for _ in 0..8 {
            crc = if crc & 1 != 0 {
                (crc >> 1) ^ 0xEDB8_8320
            } else {
                crc >> 1
            };
        }
    }
    !crc
}

fn write_zip_entries(entries: &[(String, Vec<u8>)]) -> Result<Vec<u8>, String> {
    if entries.len() > u16::MAX as usize {
        return Err("Zu viele Dateien für ein ZIP-Archiv.".into());
    }
    let mut out = Vec::new();
    let mut central = Vec::new();

    for (name, data) in entries {
        let name_bytes = name.as_bytes();
        let name_len =
            u16::try_from(name_bytes.len()).map_err(|_| format!("Dateiname zu lang: {name}"))?;
        let data_len =
            u32::try_from(data.len()).map_err(|_| format!("Datei zu gross für ZIP: {name}"))?;
        let local_offset =
            u32::try_from(out.len()).map_err(|_| "Backup-Archiv ist zu gross.".to_string())?;
        let checksum = crc32(data);

        // Local File Header
        out.extend_from_slice(&0x0403_4b50u32.to_le_bytes());
        out.extend_from_slice(&20u16.to_le_bytes()); // version needed
        out.extend_from_slice(&0x0800u16.to_le_bytes()); // UTF-8 flag
        out.extend_from_slice(&0u16.to_le_bytes()); // compression: store
        out.extend_from_slice(&0u16.to_le_bytes()); // mod time
        out.extend_from_slice(&0u16.to_le_bytes()); // mod date
        out.extend_from_slice(&checksum.to_le_bytes());
        out.extend_from_slice(&data_len.to_le_bytes());
        out.extend_from_slice(&data_len.to_le_bytes());
        out.extend_from_slice(&name_len.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes()); // extra len
        out.extend_from_slice(name_bytes);
        out.extend_from_slice(data);

        // Central Directory Entry
        central.extend_from_slice(&0x0201_4b50u32.to_le_bytes());
        central.extend_from_slice(&20u16.to_le_bytes()); // version made by
        central.extend_from_slice(&20u16.to_le_bytes()); // version needed
        central.extend_from_slice(&0x0800u16.to_le_bytes()); // UTF-8 flag
        central.extend_from_slice(&0u16.to_le_bytes()); // compression: store
        central.extend_from_slice(&0u16.to_le_bytes()); // mod time
        central.extend_from_slice(&0u16.to_le_bytes()); // mod date
        central.extend_from_slice(&checksum.to_le_bytes());
        central.extend_from_slice(&data_len.to_le_bytes());
        central.extend_from_slice(&data_len.to_le_bytes());
        central.extend_from_slice(&name_len.to_le_bytes());
        central.extend_from_slice(&0u16.to_le_bytes()); // extra len
        central.extend_from_slice(&0u16.to_le_bytes()); // comment len
        central.extend_from_slice(&0u16.to_le_bytes()); // disk number
        central.extend_from_slice(&0u16.to_le_bytes()); // internal attrs
        central.extend_from_slice(&0u32.to_le_bytes()); // external attrs
        central.extend_from_slice(&local_offset.to_le_bytes());
        central.extend_from_slice(name_bytes);
    }

    let cd_offset =
        u32::try_from(out.len()).map_err(|_| "Backup-Archiv ist zu gross.".to_string())?;
    let cd_size =
        u32::try_from(central.len()).map_err(|_| "Backup-Archiv ist zu gross.".to_string())?;
    let count = entries.len() as u16;

    out.extend_from_slice(&central);

    // End of Central Directory Record
    out.extend_from_slice(&0x0605_4b50u32.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes()); // disk
    out.extend_from_slice(&0u16.to_le_bytes()); // cd disk
    out.extend_from_slice(&count.to_le_bytes());
    out.extend_from_slice(&count.to_le_bytes());
    out.extend_from_slice(&cd_size.to_le_bytes());
    out.extend_from_slice(&cd_offset.to_le_bytes());
    out.extend_from_slice(&0u16.to_le_bytes()); // comment len

    Ok(out)
}

fn read_u16(bytes: &[u8], offset: usize) -> Result<u16, String> {
    let slice = bytes
        .get(offset..offset + 2)
        .ok_or_else(|| "Backup-ZIP ist unvollständig.".to_string())?;
    Ok(u16::from_le_bytes([slice[0], slice[1]]))
}

fn read_u32(bytes: &[u8], offset: usize) -> Result<u32, String> {
    let slice = bytes
        .get(offset..offset + 4)
        .ok_or_else(|| "Backup-ZIP ist unvollständig.".to_string())?;
    Ok(u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]))
}

/// Liest ein gespeichertes Backup-ZIP aus und prüft Signaturen, Grenzen und CRC-32-Prüfsummen.
pub fn read_zip_entries(bytes: &[u8]) -> Result<Vec<(String, Vec<u8>)>, String> {
    if bytes.len() < 22 {
        return Err("Backup-Datei ist kein gültiges ZIP.".into());
    }
    let min_start = bytes.len().saturating_sub(22 + u16::MAX as usize);
    let mut eocd = None;
    for pos in (min_start..=bytes.len() - 22).rev() {
        if bytes[pos..pos + 4] == 0x0605_4b50u32.to_le_bytes() {
            eocd = Some(pos);
            break;
        }
    }
    let eocd = eocd.ok_or_else(|| "Backup-ZIP hat kein gültiges Inhaltsverzeichnis.".to_string())?;
    let total_entries = read_u16(bytes, eocd + 10)? as usize;
    let cd_size = read_u32(bytes, eocd + 12)? as usize;
    let cd_offset = read_u32(bytes, eocd + 16)? as usize;
    let cd_end = cd_offset
        .checked_add(cd_size)
        .ok_or_else(|| "Ungültiges Backup-ZIP.".to_string())?;
    if cd_end > bytes.len() {
        return Err("Backup-ZIP ist abgeschnitten.".into());
    }

    let mut result = Vec::with_capacity(total_entries);
    let mut cursor = cd_offset;

    for _ in 0..total_entries {
        if read_u32(bytes, cursor)? != 0x0201_4b50 {
            return Err("Beschädigter Eintrag im Backup-ZIP.".into());
        }
        let method = read_u16(bytes, cursor + 10)?;
        if method != 0 {
            return Err("Unbekannte ZIP-Kompression im Backup.".into());
        }
        let expected_crc = read_u32(bytes, cursor + 16)?;
        let comp_size = read_u32(bytes, cursor + 20)? as usize;
        let uncomp_size = read_u32(bytes, cursor + 24)? as usize;
        if comp_size != uncomp_size {
            return Err("Inkonsistente Dateigrösse im Backup-ZIP.".into());
        }
        let name_len = read_u16(bytes, cursor + 28)? as usize;
        let extra_len = read_u16(bytes, cursor + 30)? as usize;
        let comment_len = read_u16(bytes, cursor + 32)? as usize;
        let local_offset = read_u32(bytes, cursor + 42)? as usize;

        let name_start = cursor + 46;
        let name_end = name_start + name_len;
        let name_slice = bytes
            .get(name_start..name_end)
            .ok_or_else(|| "Backup-ZIP ist abgeschnitten.".to_string())?;
        let name = String::from_utf8(name_slice.to_vec())
            .map_err(|_| "Ungültiger Dateiname im Backup-ZIP.".to_string())?;

        cursor = name_end + extra_len + comment_len;

        if name.ends_with('/') {
            continue;
        }

        if read_u32(bytes, local_offset)? != 0x0403_4b50 {
            return Err(format!("Beschädigter Dateikopf im Backup: {name}"));
        }
        let local_name_len = read_u16(bytes, local_offset + 26)? as usize;
        let local_extra_len = read_u16(bytes, local_offset + 28)? as usize;
        let data_start = local_offset + 30 + local_name_len + local_extra_len;
        let data_end = data_start
            .checked_add(comp_size)
            .ok_or_else(|| "Ungültige Datenlänge im Backup-ZIP.".to_string())?;
        let data = bytes
            .get(data_start..data_end)
            .ok_or_else(|| format!("Datei im Backup-ZIP unvollständig: {name}"))?;

        if crc32(data) != expected_crc {
            return Err(format!("Prüfsumme fehlerhaft im Backup: {name}"));
        }
        result.push((name, data.to_vec()));
    }

    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_root(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("amky-backup-{label}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn backup_creates_zip_with_only_inhalte_and_fortschritt() {
        let root = temp_root("create");
        let data = root.join("LernApp");
        let backups = root.join("backups");
        fs::create_dir_all(data.join("inhalte/Bash/Dateien")).unwrap();
        fs::create_dir_all(data.join("inhalte/.stversions")).unwrap();
        fs::create_dir_all(data.join("fortschritt")).unwrap();
        fs::create_dir_all(data.join("audio/bash")).unwrap();
        fs::create_dir_all(data.join("material/dateien")).unwrap();

        fs::write(data.join("inhalte/Bash/Dateien/Grundbefehle.json"), r#"{"chapter":"A"}"#).unwrap();
        fs::write(data.join("inhalte/.stversions/alt.json"), r#"{"old":true}"#).unwrap();
        fs::write(data.join("fortschritt/PC-Windows.json"), r#"{"format":"amky-fortschritt-v1"}"#).unwrap();
        fs::write(data.join("audio/bash/ton.mp3"), b"mp3-bytes").unwrap();
        fs::write(data.join("material/mat-1.json"), r#"{"format":"amky-material-v1"}"#).unwrap();
        fs::write(data.join("material/dateien/skript.pdf"), b"pdf-bytes").unwrap();

        let (name, size) = create_backup_in(&data, &backups, "amky-2026-12-13-1630.zip", BACKUP_KEEP_COUNT).unwrap();
        assert_eq!(name, "amky-2026-12-13-1630.zip");
        assert!(size > 0);
        assert!(backups.join(&name).is_file());

        let bytes = fs::read(backups.join(&name)).unwrap();
        assert!(bytes.starts_with(b"PK\x03\x04"));
        let entries = read_zip_entries(&bytes).unwrap();
        let mut keys: Vec<String> = entries.into_iter().map(|(k, _)| k).collect();
        keys.sort();
        assert_eq!(
            keys,
            vec![
                "fortschritt/PC-Windows.json".to_string(),
                "inhalte/Bash/Dateien/Grundbefehle.json".to_string(),
            ]
        );

        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn rotation_keeps_14_newest_and_ignores_foreign_files() {
        let root = temp_root("rotate");
        let data = root.join("LernApp");
        let backups = root.join("backups");
        fs::create_dir_all(data.join("inhalte/A/B")).unwrap();
        fs::create_dir_all(&backups).unwrap();
        fs::write(data.join("inhalte/A/B/C.json"), r#"{"ok":1}"#).unwrap();
        fs::write(backups.join("fremd.zip"), b"keep-me").unwrap();
        fs::write(backups.join("amky-notiz.txt"), b"keep-me-too").unwrap();

        for day in 1..=15 {
            let name = format!("amky-2026-12-{day:02}-0900.zip");
            create_backup_in(&data, &backups, &name, BACKUP_KEEP_COUNT).unwrap();
        }

        let listed = list_backup_entries(&backups).unwrap();
        assert_eq!(listed.len(), 14);
        assert_eq!(listed[0].0, "amky-2026-12-15-0900.zip");
        assert_eq!(listed[13].0, "amky-2026-12-02-0900.zip");
        assert!(!backups.join("amky-2026-12-01-0900.zip").exists());
        assert!(backups.join("fremd.zip").is_file());
        assert!(backups.join("amky-notiz.txt").is_file());

        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn restore_makes_safety_backup_and_restores_in_temp_dir() {
        let root = temp_root("restore");
        let data = root.join("LernApp");
        let backups = root.join("backups");
        fs::create_dir_all(data.join("inhalte/Bash/Dateien")).unwrap();
        fs::create_dir_all(data.join("fortschritt")).unwrap();
        fs::create_dir_all(data.join("audio/bash")).unwrap();
        fs::create_dir_all(data.join("material")).unwrap();

        fs::write(data.join("inhalte/Bash/Dateien/Eins.json"), r#"{"v":1}"#).unwrap();
        fs::write(data.join("fortschritt/PC.json"), r#"{"stand":1}"#).unwrap();
        fs::write(data.join("audio/bash/ton.mp3"), b"audio-stays").unwrap();
        fs::write(data.join("material/m1.json"), r#"{"mat":true}"#).unwrap();

        create_backup_in(&data, &backups, "amky-2026-12-12-1000.zip", BACKUP_KEEP_COUNT).unwrap();

        // Stand verändern und neues Kapitel anlegen
        fs::write(data.join("inhalte/Bash/Dateien/Eins.json"), r#"{"v":2}"#).unwrap();
        fs::write(data.join("inhalte/Bash/Dateien/Neu.json"), r#"{"neu":true}"#).unwrap();
        fs::write(data.join("fortschritt/PC.json"), r#"{"stand":2}"#).unwrap();

        let (restored_files, safety_backup) = restore_backup_in(
            &data,
            &backups,
            "amky-2026-12-12-1000.zip",
            "amky-2026-12-13-1635.zip",
            BACKUP_KEEP_COUNT,
        )
        .unwrap();

        assert_eq!(restored_files, 2);
        assert_eq!(safety_backup, "amky-2026-12-13-1635.zip");

        // Vorheriger Stand v2 wurde als Sicherheits-Backup gesichert
        let safety_bytes = fs::read(backups.join("amky-2026-12-13-1635.zip")).unwrap();
        let safety_entries = read_zip_entries(&safety_bytes).unwrap();
        assert!(safety_entries.iter().any(|(k, v)| k == "inhalte/Bash/Dateien/Eins.json" && v == br#"{"v":2}"#));
        assert!(safety_entries.iter().any(|(k, _)| k == "inhalte/Bash/Dateien/Neu.json"));

        // Aktiver Stand ist wieder v1, Neu.json weg, Audio & Material unberührt
        assert_eq!(fs::read_to_string(data.join("inhalte/Bash/Dateien/Eins.json")).unwrap(), r#"{"v":1}"#);
        assert!(!data.join("inhalte/Bash/Dateien/Neu.json").exists());
        assert_eq!(fs::read_to_string(data.join("fortschritt/PC.json")).unwrap(), r#"{"stand":1}"#);
        assert_eq!(fs::read(data.join("audio/bash/ton.mp3")).unwrap(), b"audio-stays");
        assert_eq!(fs::read_to_string(data.join("material/m1.json")).unwrap(), r#"{"mat":true}"#);

        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn restore_rejects_zip_slip_without_modifying_data() {
        let root = temp_root("zipslip");
        let data = root.join("LernApp");
        let backups = root.join("backups");
        fs::create_dir_all(data.join("inhalte/A/B")).unwrap();
        fs::create_dir_all(&backups).unwrap();
        fs::write(data.join("inhalte/A/B/C.json"), r#"{"keep":true}"#).unwrap();

        let bad_zip = write_zip_entries(&[("../ausbruch.json".into(), b"{}".to_vec())]).unwrap();
        fs::write(backups.join("amky-2026-12-13-1000.zip"), bad_zip).unwrap();

        let err = restore_backup_in(
            &data,
            &backups,
            "amky-2026-12-13-1000.zip",
            "amky-2026-12-13-1001.zip",
            BACKUP_KEEP_COUNT,
        )
        .unwrap_err();
        assert!(err.contains("Ungültiger Eintrag"));
        assert_eq!(fs::read_to_string(data.join("inhalte/A/B/C.json")).unwrap(), r#"{"keep":true}"#);
        assert!(!backups.join("amky-2026-12-13-1001.zip").exists());

        fs::remove_dir_all(&root).unwrap();
    }
}
