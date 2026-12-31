mod export;
mod fonts;
mod http;
mod import;
mod menu;
mod oauth;
mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(storage::StorageState::default())
        .manage(http::HttpState::default())
        .manage(oauth::OAuthState::default())
        .manage(menu::ZoomMenuState::<tauri::Wry>::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            menu::setup_app_menu(app.handle())?;
            Ok(())
        })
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
            storage::kv_read_settings,
            storage::kv_save_settings,
            storage::kv_save_state,
            storage::kv_save_credentials,
            export::export_write_file,
            export::export_write_files_to_dir,
            export::open_external_url,
            import::import_pick_and_read_file,
            fonts::fonts_list_families,
            menu::window_set_zoom,
            http::http_request,
            oauth::oauth_start_loopback_login,
            oauth::oauth_cancel_loopback,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
