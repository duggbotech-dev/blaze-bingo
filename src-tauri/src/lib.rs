// All game logic lives in the TypeScript frontend. The Rust side only wires up
// the plugins for storage, save/open dialogs, file writes and opening PDFs.
// Nothing here touches the network.
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running Blaze Bingo");
}
