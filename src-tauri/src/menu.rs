use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Runtime};

/// WebView へメニュー操作を通知する Tauri イベント名。
pub const MENU_ACTION_EVENT: &str = "fragmenta://menu-action";

/// OS メニューバーのカスタム項目 ID。
pub const MENU_ID_ABOUT: &str = "about";
pub const MENU_ID_MANAGE_WORKSPACES: &str = "manage-workspaces";
pub const MENU_ID_IMPORT: &str = "import";
pub const MENU_ID_EXPORT: &str = "export";
pub const MENU_ID_EXPORT_ALL_WORKSPACES: &str = "export-all-workspaces";

/// メニューイベント ID を WebView へ通知するアクション ID へ変換する。
/// 未知 ID（標準メニュー項目など）の場合は `None` を返す。
pub fn menu_id_to_action(id: &str) -> Option<&'static str> {
    match id {
        MENU_ID_ABOUT => Some(MENU_ID_ABOUT),
        MENU_ID_MANAGE_WORKSPACES => Some(MENU_ID_MANAGE_WORKSPACES),
        MENU_ID_IMPORT => Some(MENU_ID_IMPORT),
        MENU_ID_EXPORT => Some(MENU_ID_EXPORT),
        MENU_ID_EXPORT_ALL_WORKSPACES => Some(MENU_ID_EXPORT_ALL_WORKSPACES),
        _ => None,
    }
}

/// 英語固定ラベルの OS メニューバーを構築する。
/// `PredefinedMenuItem` にも明示的な英語ラベルを渡し、OS 言語による自動翻訳を避ける。
pub fn build_app_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let menu = Menu::new(app)?;

    #[cfg(target_os = "macos")]
    {
        let about = MenuItem::with_id(app, MENU_ID_ABOUT, "About fragmenta", true, None::<&str>)?;
        let services = PredefinedMenuItem::services(app, Some("Services"))?;
        let hide = PredefinedMenuItem::hide(app, Some("Hide"))?;
        let hide_others = PredefinedMenuItem::hide_others(app, Some("Hide Others"))?;
        let show_all = PredefinedMenuItem::show_all(app, Some("Show All"))?;
        let quit = PredefinedMenuItem::quit(app, Some("Quit"))?;

        let app_submenu = Submenu::with_items(
            app,
            "fragmenta",
            true,
            &[
                &about,
                &PredefinedMenuItem::separator(app)?,
                &services,
                &PredefinedMenuItem::separator(app)?,
                &hide,
                &hide_others,
                &show_all,
                &PredefinedMenuItem::separator(app)?,
                &quit,
            ],
        )?;
        menu.append(&app_submenu)?;
    }

    let manage_workspaces = MenuItem::with_id(
        app,
        MENU_ID_MANAGE_WORKSPACES,
        "Manage Workspaces...",
        true,
        None::<&str>,
    )?;
    let import_item = MenuItem::with_id(app, MENU_ID_IMPORT, "Import...", true, None::<&str>)?;
    let export_item = MenuItem::with_id(app, MENU_ID_EXPORT, "Export...", true, None::<&str>)?;
    let export_all_item = MenuItem::with_id(
        app,
        MENU_ID_EXPORT_ALL_WORKSPACES,
        "Export All Workspaces...",
        true,
        None::<&str>,
    )?;

    #[cfg(target_os = "macos")]
    let file_submenu = Submenu::with_items(
        app,
        "File",
        true,
        &[
            &manage_workspaces,
            &PredefinedMenuItem::separator(app)?,
            &import_item,
            &export_item,
            &export_all_item,
        ],
    )?;

    #[cfg(not(target_os = "macos"))]
    let file_submenu = {
        let quit = PredefinedMenuItem::quit(app, Some("Quit"))?;
        Submenu::with_items(
            app,
            "File",
            true,
            &[
                &manage_workspaces,
                &PredefinedMenuItem::separator(app)?,
                &import_item,
                &export_item,
                &export_all_item,
                &PredefinedMenuItem::separator(app)?,
                &quit,
            ],
        )?
    };
    menu.append(&file_submenu)?;

    let undo = PredefinedMenuItem::undo(app, Some("Undo"))?;
    let redo = PredefinedMenuItem::redo(app, Some("Redo"))?;
    let cut = PredefinedMenuItem::cut(app, Some("Cut"))?;
    let copy = PredefinedMenuItem::copy(app, Some("Copy"))?;
    let paste = PredefinedMenuItem::paste(app, Some("Paste"))?;
    let select_all = PredefinedMenuItem::select_all(app, Some("Select All"))?;

    let edit_submenu = Submenu::with_items(
        app,
        "Edit",
        true,
        &[
            &undo,
            &redo,
            &PredefinedMenuItem::separator(app)?,
            &cut,
            &copy,
            &paste,
            &select_all,
        ],
    )?;
    menu.append(&edit_submenu)?;

    let minimize = PredefinedMenuItem::minimize(app, Some("Minimize"))?;
    let maximize = PredefinedMenuItem::maximize(app, Some("Maximize"))?;
    let close_window = PredefinedMenuItem::close_window(app, Some("Close Window"))?;

    let window_submenu = Submenu::with_items(
        app,
        "Window",
        true,
        &[&minimize, &maximize, &close_window],
    )?;
    menu.append(&window_submenu)?;

    #[cfg(not(target_os = "macos"))]
    {
        let about = MenuItem::with_id(app, MENU_ID_ABOUT, "About fragmenta", true, None::<&str>)?;
        let help_submenu = Submenu::with_items(app, "Help", true, &[&about])?;
        menu.append(&help_submenu)?;
    }

    Ok(menu)
}

/// アプリ起動時に OS メニューバーを設定し、カスタム項目のクリックイベントを WebView へ配信する。
pub fn setup_app_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let menu = build_app_menu(app)?;
    app.set_menu(menu)?;

    app.on_menu_event(|app_handle, event| {
        if let Some(action) = menu_id_to_action(event.id().as_ref()) {
            let _ = app_handle.emit(MENU_ACTION_EVENT, action);
        }
    });

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_known_menu_ids_to_action_strings() {
        assert_eq!(menu_id_to_action(MENU_ID_ABOUT), Some("about"));
        assert_eq!(
            menu_id_to_action(MENU_ID_MANAGE_WORKSPACES),
            Some("manage-workspaces")
        );
        assert_eq!(menu_id_to_action(MENU_ID_IMPORT), Some("import"));
        assert_eq!(menu_id_to_action(MENU_ID_EXPORT), Some("export"));
        assert_eq!(
            menu_id_to_action(MENU_ID_EXPORT_ALL_WORKSPACES),
            Some("export-all-workspaces")
        );
    }

    #[test]
    fn returns_none_for_unknown_or_predefined_menu_ids() {
        assert_eq!(menu_id_to_action(""), None);
        assert_eq!(menu_id_to_action("quit"), None);
        assert_eq!(menu_id_to_action("unknown-action"), None);
    }
}
