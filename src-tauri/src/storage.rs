//! Datenordner: Pfad merken, Ordner anlegen, Kapitel lesen und schreiben.

use std::fs;
use std::io::{self, ErrorKind};
use std::path::{Component, Path, PathBuf};

use tauri::ipc::Response;
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

const SUBFOLDERS: [&str; 5] = ["inhalte", "bilder", "audio", "fortschritt", "import"];

/// Liegt im Einstellungsordner der App, weil der Pfad nur für dieses Gerät gilt.
const SETTING_FILE: &str = "datenordner.txt";

/// Gibt den Datenordner zurück und legt ihn an, falls er fehlt.
#[tauri::command]
pub fn get_data_dir(app: AppHandle) -> Result<String, String> {
    let dir = configured_dir(&app)?;
    prepare(&dir)?;
    Ok(dir.display().to_string())
}

#[tauri::command]
pub fn set_data_dir(app: AppHandle, path: String) -> Result<String, String> {
    let dir = PathBuf::from(path.trim());
    if !dir.is_absolute() {
        return Err("Bitte einen vollständigen Pfad angeben.".into());
    }
    prepare(&dir)?;
    let setting = setting_file(&app)?;
    if let Some(parent) = setting.parent() {
        fs::create_dir_all(parent).map_err(|e| describe(parent, e))?;
    }
    write_atomic(&setting, &dir.display().to_string()).map_err(|e| describe(&setting, e))?;
    Ok(dir.display().to_string())
}

/// Pfad (relativ zum durchsuchten Ordner) und Inhalt; `None`, wenn die Datei nicht lesbar ist.
type StoredFile = (String, Option<String>);

#[tauri::command]
pub fn list_chapters(app: AppHandle) -> Result<Vec<StoredFile>, String> {
    let root = configured_dir(&app)?.join("inhalte");
    let mut files = Vec::new();
    collect_json(&root, &root, &mut files).map_err(|e| describe(&root, e))?;
    Ok(files)
}

#[tauri::command]
pub fn load_chapter(
    app: AppHandle,
    topic: String,
    subtopic: String,
    chapter: String,
) -> Result<Option<String>, String> {
    let file = chapter_file(&configured_dir(&app)?, &topic, &subtopic, &chapter);
    match fs::read(&file) {
        Ok(bytes) => Ok(Some(String::from_utf8_lossy(&bytes).into_owned())),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(describe(&file, e)),
    }
}

#[tauri::command]
pub fn save_chapter(
    app: AppHandle,
    topic: String,
    subtopic: String,
    chapter: String,
    json: String,
    replace: bool,
) -> Result<String, String> {
    let dir = configured_dir(&app)?;
    prepare(&dir)?;
    let file = chapter_file(&dir, &topic, &subtopic, &chapter);
    save(&file, &json, replace).map_err(|e| describe(&file, e))?;
    Ok(file.display().to_string())
}

/// Eigene Fortschrittsdatei und die der anderen Geräte.
#[tauri::command]
pub fn load_progress(app: AppHandle) -> Result<(Option<String>, Vec<StoredFile>), String> {
    let dir = configured_dir(&app)?;
    prepare(&dir)?;
    let own = progress_file(&dir);
    let own_text = match fs::read_to_string(&own) {
        Ok(text) => Some(text),
        Err(e) if e.kind() == ErrorKind::NotFound => None,
        Err(e) => return Err(describe(&own, e)),
    };
    let root = dir.join("fortschritt");
    let mut files = Vec::new();
    collect_json(&root, &root, &mut files).map_err(|e| describe(&root, e))?;
    files.retain(|(path, _)| !same_name(path, &own));
    Ok((own_text, files))
}

#[tauri::command]
pub fn save_progress(app: AppHandle, json: String) -> Result<(), String> {
    let dir = configured_dir(&app)?;
    prepare(&dir)?;
    let file = progress_file(&dir);
    write_atomic(&file, &json).map_err(|e| describe(&file, e))
}

#[tauri::command]
pub async fn read_media(app: AppHandle, path: String) -> Result<Response, String> {
    let file = media_file(&app, &path)?;
    fs::read(&file).map(Response::new).map_err(|e| describe(&file, e))
}

/// Fragt nach dem Speicherort und kopiert das Audio dorthin. `None` heisst abgebrochen.
/// `async`, weil der Dialog den Hauptthread nicht blockieren darf.
#[tauri::command]
pub async fn save_audio(
    app: AppHandle,
    window: WebviewWindow,
    path: String,
) -> Result<Option<String>, String> {
    let source = media_file(&app, &path)?;
    fs::metadata(&source).map_err(|e| describe(&source, e))?;
    let name = source.file_name().unwrap_or_default().to_string_lossy();
    let choice = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Audio speichern")
        .set_file_name(name)
        .add_filter("MP3", &["mp3"])
        .blocking_save_file();
    let Some(choice) = choice else { return Ok(None) };
    let target = choice.into_path().map_err(|e| e.to_string())?;
    copy(&source, &target).map_err(|e| describe(&target, e))?;
    Ok(Some(target.display().to_string()))
}

/// Kopiert eine Datei. Auf sich selbst kopiert würde sie sonst geleert.
fn copy(source: &Path, target: &Path) -> io::Result<()> {
    if target.exists() && fs::canonicalize(source)? == fs::canonicalize(target)? {
        return Ok(());
    }
    fs::copy(source, target).map(|_| ())
}

fn media_file(app: &AppHandle, path: &str) -> Result<PathBuf, String> {
    if !is_media_path(path) {
        return Err(format!("{path}: kein Pfad in bilder/ oder audio/"));
    }
    Ok(configured_dir(app)?.join(path))
}

/// Verhindert, dass Lerndateien auf Dateien ausserhalb von `bilder/` und `audio/` zeigen.
fn is_media_path(path: &str) -> bool {
    let mut parts = Path::new(path).components();
    let folder = parts.next();
    ["bilder", "audio"].iter().any(|name| folder == Some(Component::Normal(name.as_ref())))
        && parts.all(|part| matches!(part, Component::Normal(_)))
}

/// Unter Windows zählt Gross-/Kleinschreibung in Dateinamen nicht.
fn same_name(path: &str, file: &Path) -> bool {
    let name = file.file_name().unwrap_or_default().to_string_lossy();
    if cfg!(windows) { name.to_lowercase() == path.to_lowercase() } else { name == path }
}

fn progress_file(dir: &Path) -> PathBuf {
    dir.join("fortschritt").join(format!("{}.json", safe_name(&device_name())))
}

fn device_name() -> String {
    std::env::var("COMPUTERNAME") // Windows
        .or_else(|_| fs::read_to_string("/etc/hostname")) // Linux
        .map(|name| name.trim().to_string())
        .ok()
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| "geraet".into())
}

fn configured_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let setting = setting_file(app)?;
    match fs::read_to_string(&setting) {
        Ok(path) if !path.trim().is_empty() => Ok(PathBuf::from(path.trim())),
        Err(e) if e.kind() != ErrorKind::NotFound => Err(describe(&setting, e)),
        _ => {
            // Nicht „Dokumente“: Dieser Ordner liegt unter Windows oft in OneDrive.
            let home = app.path().home_dir().map_err(|e| e.to_string())?;
            Ok(home.join("LernApp"))
        }
    }
}

fn setting_file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    Ok(dir.join(SETTING_FILE))
}

fn prepare(dir: &Path) -> Result<(), String> {
    for name in SUBFOLDERS {
        let folder = dir.join(name);
        fs::create_dir_all(&folder).map_err(|e| describe(&folder, e))?;
    }
    Ok(())
}

fn chapter_file(dir: &Path, topic: &str, subtopic: &str, chapter: &str) -> PathBuf {
    dir.join("inhalte")
        .join(safe_name(topic))
        .join(safe_name(subtopic))
        .join(format!("{}.json", safe_name(chapter)))
}

/// Macht aus einem Titel einen Datei- oder Ordnernamen, der unter Windows und Linux
/// gültig ist und nicht aus dem Datenordner hinausführt.
fn safe_name(title: &str) -> String {
    let replaced: String = title
        .chars()
        .map(|c| if c.is_control() || r#"<>:"/\|?*"#.contains(c) { '_' } else { c })
        .collect();
    let name = replaced.trim_start().trim_end_matches([' ', '.']);
    let stem = name.split('.').next().unwrap_or("").trim_end().to_uppercase();
    let numbered = (stem.starts_with("COM") || stem.starts_with("LPT"))
        && stem.len() == 4
        && stem.ends_with(|c: char| c.is_ascii_digit());
    if name.is_empty() || numbered || ["CON", "PRN", "AUX", "NUL"].contains(&stem.as_str()) {
        format!("_{name}")
    } else {
        name.to_string()
    }
}

fn collect_json(root: &Path, dir: &Path, files: &mut Vec<StoredFile>) -> io::Result<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        if entry.file_type()?.is_dir() {
            // .stversions enthält alte Fassungen von Syncthing. Themen wie „.NET“ bleiben sichtbar.
            if name != ".stversions" {
                collect_json(root, &path, files)?;
            }
        } else if path.extension().is_some_and(|e| e.eq_ignore_ascii_case("json")) {
            let relative = path.strip_prefix(root).unwrap_or(&path).display().to_string();
            let text = fs::read(&path).ok();
            files.push((relative, text.map(|b| String::from_utf8_lossy(&b).into_owned())));
        }
    }
    Ok(())
}

fn save(file: &Path, json: &str, replace: bool) -> io::Result<()> {
    if !replace && file.try_exists()? {
        return Err(io::Error::new(ErrorKind::AlreadyExists, "Kapitel existiert bereits"));
    }
    if let Some(parent) = file.parent() {
        fs::create_dir_all(parent)?;
    }
    write_atomic(file, json)
}

/// Schreibt zuerst eine temporäre Datei. Bei einem Absturz bleibt die alte Datei heil.
fn write_atomic(file: &Path, text: &str) -> io::Result<()> {
    let temporary = file.with_extension("tmp");
    let result = fs::write(&temporary, text).and_then(|()| fs::rename(&temporary, file));
    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    result
}

fn describe(path: &Path, error: io::Error) -> String {
    format!("{}: {error}", path.display())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_are_safe() {
        assert_eq!(safe_name("Grundbefehle"), "Grundbefehle");
        assert_eq!(safe_name("C/C++: Zeiger?"), "C_C++_ Zeiger_");
        assert_eq!(safe_name(".NET"), ".NET");
        assert_eq!(safe_name("Ende. "), "Ende");
        assert_eq!(safe_name(".."), "_");
        assert_eq!(safe_name(r"..\..\x"), ".._.._x");
        assert_eq!(safe_name("con"), "_con");
        assert_eq!(safe_name("Com1.alt"), "_Com1.alt");
        assert_eq!(safe_name("Comic"), "Comic");
    }

    #[test]
    fn media_stays_in_its_folders() {
        assert!(is_media_path("bilder/a.png"));
        assert!(is_media_path("bilder/netz/a.png"));
        assert!(is_media_path("audio/bash/a.mp3"));
        assert!(!is_media_path("bilder/../fortschritt/a.json"));
        assert!(!is_media_path("inhalte/a.png"));
        assert!(!is_media_path("/bilder/a.png"));
        assert!(!is_media_path(""));
    }

    #[test]
    fn copying_onto_itself_keeps_the_file() {
        let dir = std::env::temp_dir().join(format!("amky-copy-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let (a, b) = (dir.join("a.mp3"), dir.join("b.mp3"));
        fs::write(&a, "ton").unwrap();
        copy(&a, &a).unwrap();
        copy(&a, &b).unwrap();
        assert_eq!(fs::read_to_string(&a).unwrap(), "ton");
        assert_eq!(fs::read_to_string(&b).unwrap(), "ton");
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn own_progress_is_recognised() {
        let own = Path::new("fortschritt").join("PC.json");
        assert!(same_name("PC.json", &own));
        assert!(!same_name("PC2.json", &own));
        assert_eq!(same_name("pc.json", &own), cfg!(windows));
    }

    #[test]
    fn existing_chapter_is_only_replaced_on_request() {
        let dir = std::env::temp_dir().join(format!("amky-test-{}", std::process::id()));
        prepare(&dir).unwrap();
        let file = chapter_file(&dir, "Bash", "Dateien", "Grundbefehle");

        save(&file, "alt", false).unwrap();
        let error = save(&file, "neu", false).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::AlreadyExists);
        assert_eq!(fs::read_to_string(&file).unwrap(), "alt");

        save(&file, "neu", true).unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), "neu");
        assert_eq!(fs::read_dir(file.parent().unwrap()).unwrap().count(), 1);

        let root = dir.join("inhalte");
        fs::write(root.join("notiz.txt"), "x").unwrap();
        fs::create_dir(root.join(".stversions")).unwrap();
        fs::write(root.join(".stversions/alt.json"), "x").unwrap();
        let mut files = Vec::new();
        collect_json(&root, &root, &mut files).unwrap();
        assert_eq!(files.len(), 1);
        assert!(files[0].0.starts_with("Bash"));
        assert_eq!(files[0].1.as_deref(), Some("neu"));

        fs::remove_dir_all(&dir).unwrap();
    }
}
