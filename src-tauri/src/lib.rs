mod backup;
mod storage;

/// Google AI Studio (TTS), um neue Audios zu erstellen
const TTS_PAGE: &str = "https://aistudio.google.com/generate-speech";

/// Öffnet die feste Adresse im Standardbrowser.
#[tauri::command]
fn open_tts_page() -> Result<(), String> {
    if cfg!(mobile) {
        return Err(format!("Öffne diese Adresse im Browser: {TTS_PAGE}"));
    }
    let mut command = if cfg!(windows) {
        let mut command = std::process::Command::new("rundll32");
        command.arg("url.dll,FileProtocolHandler");
        command
    } else {
        std::process::Command::new("xdg-open")
    };
    command
        .arg(TTS_PAGE)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Browser lässt sich nicht öffnen: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_fs::init());
    builder
        .invoke_handler(tauri::generate_handler![
            storage::get_data_dir,
            storage::set_data_dir,
            storage::get_device,
            storage::set_device_name,
            storage::list_chapters,
            storage::load_chapter,
            storage::save_chapter,
            storage::move_chapter,
            storage::delete_chapter,
            storage::delete_media,
            storage::list_materials,
            storage::save_material,
            storage::delete_material,
            storage::open_material_file,
            storage::open_url,
            storage::load_progress,
            storage::save_progress,
            storage::read_media,
            storage::save_media,
            storage::save_audio,
            storage::save_export_file,
            backup::list_backups,
            backup::create_backup,
            backup::restore_backup,
            open_tts_page,
        ])
        .run(tauri::generate_context!())
        .expect("Amky konnte nicht gestartet werden");
}
