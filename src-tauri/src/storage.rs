//! Datenordner: Pfad merken, Ordner anlegen, Kapitel lesen und schreiben.

use std::fs;
use std::io::{self, ErrorKind, Write};
use std::path::{Component, Path, PathBuf};

use tauri::ipc::Response;
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::{DialogExt, FilePath};

const SUBFOLDERS: [&str; 6] = ["inhalte", "bilder", "audio", "fortschritt", "import", "material"];

/// Beide liegen im Einstellungsordner der App, weil sie nur für dieses Gerät gelten.
const DIR_SETTING: &str = "datenordner.txt";
const DEVICE_SETTING: &str = "geraetename.txt";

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
    write_setting(&app, DIR_SETTING, &dir.display().to_string())?;
    Ok(dir.display().to_string())
}

/// Gerätename (`None` vor dem ersten Start), Vorschlag und ob es für den Namen schon Fortschritt gibt.
#[tauri::command]
pub fn get_device(app: AppHandle) -> Result<(Option<String>, String, bool), String> {
    let name = read_setting(&app, DEVICE_SETTING)?;
    let dir = configured_dir(&app)?;
    let used = name.as_ref().is_some_and(|name| existing_progress(&dir, name).is_some());
    Ok((name, suggested_name(), used))
}

/// Gibt den gespeicherten Namen zurück. `None` heisst: Für den Namen gibt es schon eine
/// Fortschrittsdatei, vielleicht von einem anderen Gerät. Dann muss der Nutzer bestätigen.
#[tauri::command]
pub fn set_device_name(
    app: AppHandle,
    name: String,
    confirmed: bool,
) -> Result<Option<String>, String> {
    let mut name = check_device_name(&name)?;
    if read_setting(&app, DEVICE_SETTING)?.as_ref() != Some(&name)
        && let Some(existing) = existing_progress(&configured_dir(&app)?, &name)
    {
        if !confirmed {
            return Ok(None);
        }
        name = existing; // gleiche Schreibweise, sonst entsteht unter Linux eine zweite Datei
    }
    write_setting(&app, DEVICE_SETTING, &name)?;
    Ok(Some(name))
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

/// Verschiebt ein Kapitel. `path` ist die Datei relativ zu `inhalte/`, `json` ihr neuer Inhalt.
#[tauri::command]
pub fn move_chapter(
    app: AppHandle,
    path: String,
    topic: String,
    subtopic: String,
    chapter: String,
    json: String,
) -> Result<(), String> {
    let dir = configured_dir(&app)?;
    let root = dir.join("inhalte");
    let source = content_file(&root, &path)?;
    let target = chapter_file(&dir, &topic, &subtopic, &chapter);
    move_file(&root, &source, &target, &json).map_err(|e| describe(&target, e))
}

/// Löscht ein Kapitel. `path` ist die Datei relativ zu `inhalte/`.
#[tauri::command]
pub fn delete_chapter(app: AppHandle, path: String) -> Result<(), String> {
    let root = configured_dir(&app)?.join("inhalte");
    let file = content_file(&root, &path)?;
    delete_file(&root, &file).map_err(|e| describe(&file, e))
}

/// Löscht ein Audio, Bild oder eine Materialdatei, die nicht mehr gebraucht wird.
#[tauri::command]
pub fn delete_media(app: AppHandle, path: String) -> Result<(), String> {
    let file = media_file(&app, &path)?;
    // is_media_path hat geprüft, dass der erste Teil bilder, audio oder material ist.
    let folder = Path::new(&path).iter().next().unwrap_or_default();
    delete_file(&configured_dir(&app)?.join(folder), &file).map_err(|e| describe(&file, e))
}

/// Alle gespeicherten Material-Einträge (nur JSON-Dateien in `material/`).
#[tauri::command]
pub fn list_materials(app: AppHandle) -> Result<Vec<StoredFile>, String> {
    let dir = configured_dir(&app)?;
    prepare(&dir)?;
    let root = dir.join("material");
    let mut files = Vec::new();
    for entry in fs::read_dir(&root).map_err(|e| describe(&root, e))? {
        let entry = entry.map_err(|e| describe(&root, e))?;
        let path = entry.path();
        if entry.file_type().map_err(|e| describe(&path, e))?.is_file()
            && path.extension().is_some_and(|e| e.eq_ignore_ascii_case("json"))
        {
            let name = entry.file_name().to_string_lossy().into_owned();
            let text = fs::read(&path).ok();
            files.push((name, text.map(|b| String::from_utf8_lossy(&b).into_owned())));
        }
    }
    Ok(files)
}

/// Speichert einen Material-Eintrag als eigene JSON-Datei in `material/<id>.json`.
#[tauri::command]
pub fn save_material(app: AppHandle, id: String, json: String) -> Result<(), String> {
    let dir = configured_dir(&app)?;
    prepare(&dir)?;
    let file = material_json_file(&dir, &id)?;
    write_atomic(&file, &json).map_err(|e| describe(&file, e))
}

/// Löscht einen Material-Eintrag (`material/<id>.json`).
#[tauri::command]
pub fn delete_material(app: AppHandle, id: String) -> Result<(), String> {
    let dir = configured_dir(&app)?;
    let root = dir.join("material");
    let file = material_json_file(&dir, &id)?;
    delete_file(&root, &file).map_err(|e| describe(&file, e))
}

/// Öffnet eine gespeicherte Materialdatei (z. B. PDF) mit dem Standardprogramm.
/// Ausführbare Programme und Skripte werden blockiert.
#[tauri::command]
pub fn open_material_file(app: AppHandle, path: String) -> Result<(), String> {
    if !is_safe_material_file_path(&path) {
        return Err("Dieser Dateityp darf aus Sicherheitsgründen nicht direkt geöffnet werden.".into());
    }
    let file = configured_dir(&app)?.join(&path);
    if !file.is_file() {
        return Err(format!("Datei fehlt: {path}"));
    }
    if cfg!(mobile) {
        return Err(format!("Datei liegt im Datenordner unter: {path}"));
    }
    open_with_os(file.as_os_str())
}

/// Öffnet einen sicheren Web-Link (nur http/https) im Standardbrowser.
#[tauri::command]
pub fn open_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !is_safe_http_url(trimmed) {
        return Err("Nur Links mit http:// oder https:// dürfen geöffnet werden.".into());
    }
    if cfg!(mobile) {
        return Err(format!("Öffne diese Adresse im Browser: {trimmed}"));
    }
    open_with_os(trimmed.as_ref())
}

fn open_with_os(target: &std::ffi::OsStr) -> Result<(), String> {
    let mut command = if cfg!(windows) {
        let mut cmd = std::process::Command::new("rundll32");
        cmd.arg("url.dll,FileProtocolHandler");
        cmd
    } else if cfg!(target_os = "macos") {
        std::process::Command::new("open")
    } else {
        std::process::Command::new("xdg-open")
    };
    command
        .arg(target)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Lässt sich nicht öffnen: {e}"))
}

fn material_json_file(dir: &Path, id: &str) -> Result<PathBuf, String> {
    let valid = !id.is_empty()
        && id.len() <= 80
        && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if !valid {
        return Err(format!("{id}: ungültige Material-ID"));
    }
    Ok(dir.join("material").join(format!("{id}.json")))
}

fn is_safe_http_url(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    (lower.starts_with("http://") || lower.starts_with("https://"))
        && !url.chars().any(|c| c.is_control())
}

const BLOCKED_EXTENSIONS: [&str; 37] = [
    "exe", "msi", "msp", "bat", "cmd", "com", "scr", "pif", "cpl", "dll", "sys",
    "ps1", "psm1", "psd1", "vbs", "vbe", "js", "jse", "mjs", "cjs", "wsf", "wsh", "hta",
    "lnk", "reg", "inf", "jar", "sh", "bash", "zsh", "ksh", "csh", "command", "appimage",
    "deb", "rpm", "html",
];

fn is_safe_material_file_path(path: &str) -> bool {
    let mut parts = Path::new(path).components();
    if parts.next() != Some(Component::Normal("material".as_ref()))
        || parts.next() != Some(Component::Normal("dateien".as_ref()))
    {
        return false;
    }
    let Some(Component::Normal(file_name)) = parts.next() else {
        return false;
    };
    if parts.next().is_some() {
        return false;
    }
    let Some(ext) = Path::new(file_name).extension().and_then(|e| e.to_str()) else {
        return false;
    };
    let ext = ext.to_ascii_lowercase();
    !ext.is_empty()
        && ext != "htm"
        && ext != "xhtml"
        && ext != "apk"
        && ext != "dmg"
        && ext != "pkg"
        && ext != "ipa"
        && !BLOCKED_EXTENSIONS.contains(&ext.as_str())
}

/// Nur Lerndateien innerhalb von `inhalte/`
fn content_file(root: &Path, path: &str) -> Result<PathBuf, String> {
    let relative = Path::new(path);
    let inside = relative.components().all(|part| matches!(part, Component::Normal(_)));
    if !inside || !relative.extension().is_some_and(|e| e.eq_ignore_ascii_case("json")) {
        return Err(format!("{path}: keine Lerndatei in inhalte/"));
    }
    Ok(root.join(relative))
}

/// Eine Datei, die schon fehlt, gilt als gelöscht.
fn delete_file(root: &Path, file: &Path) -> io::Result<()> {
    match fs::remove_file(file) {
        Err(e) if e.kind() != ErrorKind::NotFound => return Err(e),
        _ => remove_empty_folders(root, file),
    }
    Ok(())
}

/// Räumt leere Ordner bis `root` auf. remove_dir löscht nie einen Ordner mit Inhalt.
fn remove_empty_folders(root: &Path, file: &Path) {
    for folder in file.ancestors().skip(1).take_while(|folder| *folder != root) {
        if fs::remove_dir(folder).is_err() {
            break;
        }
    }
}

fn move_file(root: &Path, source: &Path, target: &Path, json: &str) -> io::Result<()> {
    let from = fs::canonicalize(source)?;
    if target.exists() && from == fs::canonicalize(target)? {
        return write_atomic(source, json); // nur der Titel ändert sich, nicht der Dateiname
    }
    save(target, json, false)?;
    if let Err(e) = fs::remove_file(source) {
        let _ = fs::remove_file(target); // sonst gäbe es das Kapitel doppelt
        return Err(e);
    }
    remove_empty_folders(root, source);
    Ok(())
}

/// Eigene Fortschrittsdatei und die der anderen Geräte.
#[tauri::command]
pub fn load_progress(app: AppHandle) -> Result<(Option<String>, Vec<StoredFile>), String> {
    let dir = configured_dir(&app)?;
    prepare(&dir)?;
    let own = progress_file(&app, &dir)?;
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
    let file = progress_file(&app, &dir)?;
    write_atomic(&file, &json).map_err(|e| describe(&file, e))
}

#[tauri::command]
pub async fn read_media(app: AppHandle, path: String) -> Result<Response, String> {
    let file = media_file(&app, &path)?;
    fs::read(&file).map(Response::new).map_err(|e| describe(&file, e))
}

/// Schreibt ein Stück einer Datei nach `bilder/` oder `audio/`. Erst nach dem letzten Stück
/// ersetzt sie eine vorhandene Datei, ein abgebrochener Import macht also nichts kaputt.
#[tauri::command]
pub async fn save_media(
    app: AppHandle,
    path: String,
    bytes: Vec<u8>,
    first: bool,
    last: bool,
) -> Result<(), String> {
    let file = media_file(&app, &path)?;
    write_part(&file, &bytes, first, last).map_err(|e| describe(&file, e))
}

fn write_part(file: &Path, bytes: &[u8], first: bool, last: bool) -> io::Result<()> {
    let temporary = file.with_extension("tmp");
    if first {
        if let Some(parent) = file.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut tmp = fs::File::create(&temporary)?;
        tmp.write_all(bytes)?;
        if last {
            tmp.sync_all()?;
        }
    } else {
        let mut tmp = fs::OpenOptions::new().append(true).open(&temporary)?;
        tmp.write_all(bytes)?;
        if last {
            tmp.sync_all()?;
        }
    }
    if last { fs::rename(&temporary, file) } else { Ok(()) }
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
    let extension = source.extension().unwrap_or_default().to_string_lossy().to_lowercase();
    let dialog = app.dialog().file();
    #[cfg(desktop)]
    let dialog = dialog.set_parent(&window);
    #[cfg(mobile)]
    let _ = window;
    let choice = dialog
        .set_title("Audio speichern")
        .set_file_name(name)
        .add_filter(extension.to_uppercase(), &[extension.as_str()])
        .blocking_save_file();
    let Some(choice) = choice else { return Ok(None) };
    save_copy(&app, &source, choice).map(Some)
}

#[cfg(not(target_os = "android"))]
fn save_copy(_: &AppHandle, source: &Path, choice: FilePath) -> Result<String, String> {
    let target = choice.into_path().map_err(|e| e.to_string())?;
    copy(source, &target).map_err(|e| describe(&target, e))?;
    Ok(target.display().to_string())
}

/// Android gibt statt eines Pfads eine `content://`-Adresse zurück.
#[cfg(target_os = "android")]
fn save_copy(app: &AppHandle, source: &Path, choice: FilePath) -> Result<String, String> {
    use tauri_plugin_fs::{FsExt, OpenOptions};
    let mut options = OpenOptions::new();
    options.write(true).truncate(true);
    fs::File::open(source)
        .and_then(|mut from| io::copy(&mut from, &mut app.fs().open(choice, options)?))
        .map_err(|e| describe(source, e))?;
    Ok(source.file_name().unwrap_or_default().to_string_lossy().into_owned())
}

/// Fragt nach dem Speicherort und schreibt eine Export-Datei (ZIP oder CSV). `None` heisst abgebrochen.
#[tauri::command]
pub async fn save_export_file(
    app: AppHandle,
    window: WebviewWindow,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<Option<String>, String> {
    let clean_name = safe_name(&file_name);
    let extension = Path::new(&clean_name)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("zip")
        .to_lowercase();
    let dialog = app.dialog().file();
    #[cfg(desktop)]
    let dialog = dialog.set_parent(&window);
    #[cfg(mobile)]
    let _ = window;
    let choice = dialog
        .set_title("Export speichern")
        .set_file_name(&clean_name)
        .add_filter(extension.to_uppercase(), &[extension.as_str()])
        .blocking_save_file();
    let Some(choice) = choice else { return Ok(None) };
    write_export_choice(&app, &clean_name, &bytes, choice).map(Some)
}

#[cfg(not(target_os = "android"))]
fn write_export_choice(
    _: &AppHandle,
    _: &str,
    bytes: &[u8],
    choice: FilePath,
) -> Result<String, String> {
    let target = choice.into_path().map_err(|e| e.to_string())?;
    fs::write(&target, bytes).map_err(|e| describe(&target, e))?;
    Ok(target.display().to_string())
}

#[cfg(target_os = "android")]
fn write_export_choice(
    app: &AppHandle,
    name: &str,
    bytes: &[u8],
    choice: FilePath,
) -> Result<String, String> {
    use tauri_plugin_fs::{FsExt, OpenOptions};
    let mut options = OpenOptions::new();
    options.write(true).truncate(true);
    let mut file = app.fs().open(choice, options).map_err(|e| e.to_string())?;
    file.write_all(bytes).map_err(|e| e.to_string())?;
    Ok(name.to_string())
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
        return Err(format!("{path}: kein Pfad in bilder/, audio/ oder material/dateien/"));
    }
    Ok(configured_dir(app)?.join(path))
}

/// Verhindert, dass Dateien ausserhalb von `bilder/`, `audio/` und `material/dateien/` gelesen/geschrieben werden.
fn is_media_path(path: &str) -> bool {
    if is_safe_material_file_path(path) {
        return true;
    }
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

fn progress_file(app: &AppHandle, dir: &Path) -> Result<PathBuf, String> {
    let name = read_setting(app, DEVICE_SETTING)?.ok_or("Dieses Gerät hat noch keinen Namen.")?;
    Ok(dir.join("fortschritt").join(format!("{}.json", safe_name(&name))))
}

/// Der Name wird unverändert zum Dateinamen, darum nur gültige Dateinamen annehmen.
fn check_device_name(name: &str) -> Result<String, String> {
    let name = name.trim();
    if name.is_empty() {
        return Err("Bitte einen Gerätenamen angeben.".into());
    }
    if name.chars().count() > 50 {
        return Err("Der Gerätename darf höchstens 50 Zeichen haben.".into());
    }
    if safe_name(name) != name {
        return Err(r#"Dieser Name geht nicht als Dateiname. Nicht erlaubt sind < > : " / \ | ? * und ein Punkt am Ende."#.into());
    }
    Ok(name.to_string())
}

/// Name der vorhandenen Fortschrittsdatei. Gross-/Kleinschreibung zählt nicht, weil Windows
/// nach dem Synchronisieren beide Dateien für dieselbe hält.
fn existing_progress(dir: &Path, name: &str) -> Option<String> {
    let wanted = name.to_lowercase();
    // Ein Ordner, der fehlt oder nicht lesbar ist, meldet sich beim Laden des Fortschritts.
    fs::read_dir(dir.join("fortschritt")).ok()?.flatten().find_map(|entry| {
        let file = entry.file_name().to_string_lossy().into_owned();
        let stem = file.strip_suffix(".json")?;
        (stem.to_lowercase() == wanted).then(|| stem.to_string())
    })
}

/// Computername plus Betriebssystem, z. B. „LnvAmar-Windows“ oder „IdeaPad-Xubuntu“
fn suggested_name() -> String {
    let system = if cfg!(windows) {
        "Windows".into()
    } else if cfg!(target_os = "android") {
        "Android".into()
    } else {
        let desktop = std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_default();
        fs::read_to_string("/etc/os-release")
            .ok()
            .and_then(|text| distribution(&text, &desktop))
            .unwrap_or_else(|| "Linux".into())
    };
    let computer = computer_name()
        .unwrap_or_else(|| if cfg!(mobile) { "Handy" } else { "Geraet" }.into());
    safe_name(&format!("{computer}-{system}"))
}

/// Erstes Wort von NAME in /etc/os-release. Xubuntu nennt sich dort auch „Ubuntu“ und ist nur an der
/// Arbeitsumgebung XFCE erkennbar. Ohne Unterschied bekämen beide auf einem Gerät denselben Namen.
fn distribution(os_release: &str, desktop: &str) -> Option<String> {
    let name = os_release.lines().find_map(|line| line.strip_prefix("NAME="))?;
    let name = name.trim_matches(['"', '\'']).split_whitespace().next()?;
    let xfce = desktop.split(':').any(|part| part.eq_ignore_ascii_case("xfce"));
    Some(if name == "Ubuntu" && xfce { "Xubuntu" } else { name }.into())
}

#[cfg(windows)]
fn computer_name() -> Option<String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    // COMPUTERNAME ist immer in Grossbuchstaben, hostname behält die Schreibweise.
    std::process::Command::new("hostname")
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()
        .and_then(|output| String::from_utf8(output.stdout).ok())
        .or_else(|| std::env::var("COMPUTERNAME").ok())
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty())
}

#[cfg(not(windows))]
fn computer_name() -> Option<String> {
    fs::read_to_string("/etc/hostname")
        .ok()
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty())
}

pub(crate) fn configured_dir(app: &AppHandle) -> Result<PathBuf, String> {
    match read_setting(app, DIR_SETTING)? {
        Some(path) => Ok(PathBuf::from(path)),
        None => {
            // Nicht „Dokumente“: Dieser Ordner liegt unter Windows oft in OneDrive.
            // Auf Android ist „Dokumente“ der eigene Ordner der App, ausserhalb darf sie nicht schreiben.
            let paths = app.path();
            let parent = if cfg!(mobile) { paths.document_dir() } else { paths.home_dir() };
            Ok(parent.map_err(|e| e.to_string())?.join("LernApp"))
        }
    }
}

fn setting_file(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    let dir = match std::env::var_os("AMKY_CONFIG_DIR") {
        Some(custom) if !custom.is_empty() => PathBuf::from(custom),
        _ => app.path().app_config_dir().map_err(|e| e.to_string())?,
    };
    Ok(dir.join(name))
}

/// `None`, wenn die Einstellung fehlt oder leer ist.
fn read_setting(app: &AppHandle, name: &str) -> Result<Option<String>, String> {
    let file = setting_file(app, name)?;
    match fs::read_to_string(&file) {
        Ok(text) => Ok(Some(text.trim().to_string()).filter(|text| !text.is_empty())),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(describe(&file, e)),
    }
}

fn write_setting(app: &AppHandle, name: &str, text: &str) -> Result<(), String> {
    let file = setting_file(app, name)?;
    if let Some(parent) = file.parent() {
        fs::create_dir_all(parent).map_err(|e| describe(parent, e))?;
    }
    write_atomic(&file, text).map_err(|e| describe(&file, e))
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

/// Schreibt zuerst eine temporäre Datei und leert den OS-Schreibpuffer via `sync_all()` (fsync).
/// Bei einem Absturz oder Stromausfall bleibt die alte Datei unbeschädigt.
fn write_atomic(file: &Path, text: &str) -> io::Result<()> {
    let temporary = file.with_extension("tmp");
    let result = fs::File::create(&temporary).and_then(|mut tmp| {
        tmp.write_all(text.as_bytes())?;
        tmp.sync_all()?;
        drop(tmp);
        fs::rename(&temporary, file)
    });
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
        assert!(is_media_path("material/dateien/skript-12345678.pdf"));
        assert!(!is_media_path("material/dateien/programm.exe"));
        assert!(!is_media_path("material/dateien/skript.ps1"));
        assert!(!is_media_path("material/a.json"));
        assert!(!is_media_path("bilder/../fortschritt/a.json"));
        assert!(!is_media_path("inhalte/a.png"));
        assert!(!is_media_path("/bilder/a.png"));
        assert!(!is_media_path(""));
    }

    #[test]
    fn urls_and_material_files_are_checked() {
        assert!(is_safe_http_url("https://www.youtube.com/watch?v=123"));
        assert!(is_safe_http_url("http://example.com"));
        assert!(!is_safe_http_url("file:///C:/Windows/cmd.exe"));
        assert!(!is_safe_http_url("javascript:alert(1)"));
        assert!(!is_safe_http_url("https://example.com\nrm -rf /"));
        assert!(is_safe_material_file_path("material/dateien/notizen-abc.pdf"));
        assert!(!is_safe_material_file_path("material/dateien/test.bat"));
        assert!(!is_safe_material_file_path("material/dateien/sub/test.pdf"));
        assert!(!is_safe_material_file_path("material/dateien/../x.pdf"));
    }

    #[test]
    fn media_arrives_in_parts() {
        let dir = std::env::temp_dir().join(format!("amky-media-{}", std::process::id()));
        let file = dir.join("audio/bash/a.mp3");
        write_part(&file, b"alt", true, true).unwrap();
        write_part(&file, b"ne", true, false).unwrap();
        assert_eq!(fs::read(&file).unwrap(), b"alt");
        write_part(&file, b"u", false, true).unwrap();
        assert_eq!(fs::read(&file).unwrap(), b"neu");
        assert_eq!(fs::read_dir(file.parent().unwrap()).unwrap().count(), 1);
        fs::remove_dir_all(&dir).unwrap();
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
    fn device_names_become_file_names() {
        assert_eq!(check_device_name(" LnvAmar-Windows ").unwrap(), "LnvAmar-Windows");
        for bad in ["", "  ", "a/b", "..", "PC.", "con"] {
            assert!(check_device_name(bad).is_err(), "{bad}");
        }
        assert!(check_device_name(&"x".repeat(51)).is_err());
        assert!(check_device_name(&suggested_name()).is_ok());
    }

    #[test]
    fn systems_on_one_computer_get_different_names() {
        let ubuntu = "PRETTY_NAME=\"Ubuntu 24.04 LTS\"\nNAME=\"Ubuntu\"\n";
        assert_eq!(distribution(ubuntu, "ubuntu:GNOME").as_deref(), Some("Ubuntu"));
        assert_eq!(distribution(ubuntu, "XFCE").as_deref(), Some("Xubuntu"));
        assert_eq!(distribution("NAME='Debian GNU/Linux'", "XFCE").as_deref(), Some("Debian"));
        assert_eq!(distribution("ID=x", ""), None);
    }

    #[test]
    fn used_device_names_are_found() {
        let dir = std::env::temp_dir().join(format!("amky-device-{}", std::process::id()));
        assert_eq!(existing_progress(&dir, "PC"), None);
        prepare(&dir).unwrap();
        fs::write(dir.join("fortschritt/IdeaPad-Xubuntu.json"), "{}").unwrap();
        assert_eq!(existing_progress(&dir, "ideapad-xubuntu").as_deref(), Some("IdeaPad-Xubuntu"));
        assert_eq!(existing_progress(&dir, "IdeaPad-Ubuntu"), None);
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn chapters_move_between_folders() {
        let dir = std::env::temp_dir().join(format!("amky-move-{}", std::process::id()));
        prepare(&dir).unwrap();
        let root = dir.join("inhalte");
        let (a, b) = (chapter_file(&dir, "A", "B", "1"), chapter_file(&dir, "A", "B", "2"));
        save(&a, "a", false).unwrap();
        save(&b, "b", false).unwrap();

        // Besetztes Ziel: nichts ändert sich.
        assert!(move_file(&root, &a, &b, "neu").is_err());
        assert_eq!(fs::read_to_string(&a).unwrap(), "a");
        assert_eq!(fs::read_to_string(&b).unwrap(), "b");

        move_file(&root, &a, &chapter_file(&dir, "X", "Y", "1"), "a2").unwrap();
        assert_eq!(fs::read_to_string(root.join("X/Y/1.json")).unwrap(), "a2");
        assert!(!a.exists() && b.exists());
        move_file(&root, &b, &b, "b2").unwrap();
        assert_eq!(fs::read_to_string(&b).unwrap(), "b2");
        move_file(&root, &b, &chapter_file(&dir, "X", "Y", "2"), "b3").unwrap();
        assert!(!root.join("A").exists() && root.exists());
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn only_the_chosen_chapter_is_deleted() {
        let dir = std::env::temp_dir().join(format!("amky-delete-{}", std::process::id()));
        prepare(&dir).unwrap();
        let root = dir.join("inhalte");
        for path in ["", "..", "../fortschritt/PC.json", "A/../../x.json", "/x.json", "A", "A/x.txt"] {
            assert!(content_file(&root, path).is_err(), "{path}");
        }
        let (a, b) = (chapter_file(&dir, "A", "B", "1"), chapter_file(&dir, "A", "C", "2"));
        save(&a, "a", false).unwrap();
        save(&b, "b", false).unwrap();
        delete_file(&root, &content_file(&root, "A/B/1.json").unwrap()).unwrap();
        assert!(!a.exists() && !root.join("A/B").exists() && b.exists());
        delete_file(&root, &a).unwrap(); // schon weg
        delete_file(&root, &b).unwrap();
        assert!(!root.join("A").exists() && root.exists());
        fs::remove_dir_all(&dir).unwrap();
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

    #[test]
    fn write_atomic_flushes_and_leaves_no_temp_file() {
        let dir = std::env::temp_dir().join(format!("amky-atomic-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("fortschritt.json");
        write_atomic(&file, "{\"v\":1}").unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), "{\"v\":1}");
        write_atomic(&file, "{\"v\":2}").unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), "{\"v\":2}");
        assert!(!file.with_extension("tmp").exists());
        fs::remove_dir_all(&dir).unwrap();
    }
}
