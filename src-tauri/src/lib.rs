mod export;
mod http;
mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(storage::StorageState::default())
        .manage(http::HttpState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            storage::snapshot_load,
            storage::snapshot_save,
            storage::snapshot_clear,
            storage::image_get,
            storage::image_save,
            storage::image_delete,
            storage::image_list_ids,
            storage::image_get_meta,
            storage::kv_load_all,
            storage::kv_save_settings,
            storage::kv_save_credentials,
            export::export_write_file,
            export::export_write_files_to_dir,
            export::open_external_url,
            http::http_request,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
