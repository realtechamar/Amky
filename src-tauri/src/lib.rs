pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("Amky konnte nicht gestartet werden");
}
