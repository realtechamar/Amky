mod storage;

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            storage::get_data_dir,
            storage::set_data_dir,
            storage::list_chapters,
            storage::load_chapter,
            storage::save_chapter,
        ])
        .run(tauri::generate_context!())
        .expect("Amky konnte nicht gestartet werden");
}
