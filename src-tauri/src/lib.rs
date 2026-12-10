#[tauri::command]
fn check_bundled_soundfont(app: tauri::AppHandle, path: String) -> bool {
    let clean = path.trim_start_matches('/');
    app.asset_resolver().get(clean.to_string()).is_some()
}

#[tauri::command]
fn read_bundled_soundfont(
    app: tauri::AppHandle,
    path: String,
) -> Result<tauri::ipc::Response, String> {
    let clean = path.trim_start_matches('/');
    match app.asset_resolver().get(clean.to_string()) {
        Some(asset) => Ok(tauri::ipc::Response::new(asset.bytes)),
        None => Err(format!("Bundled SoundFont not found: {}", clean)),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            check_bundled_soundfont,
            read_bundled_soundfont
        ])
        .run(tauri::generate_context!())
        .expect("error while running AlphaGuitar");
}
