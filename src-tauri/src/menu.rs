use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Manager, Runtime, State, WebviewWindow};

/// WebView へメニュー操作を通知する Tauri イベント名。
pub const MENU_ACTION_EVENT: &str = "fragmenta://menu-action";

/// ズーム倍率の許容範囲。
pub const MIN_ZOOM_FACTOR: f64 = 0.5;
pub const MAX_ZOOM_FACTOR: f64 = 2.0;

/// OS メニューバーのカスタム項目 ID。
pub const MENU_ID_ABOUT: &str = "about";
pub const MENU_ID_MANAGE_WORKSPACES: &str = "manage-workspaces";
pub const MENU_ID_IMPORT: &str = "import";
pub const MENU_ID_EXPORT: &str = "export";
pub const MENU_ID_EXPORT_ALL_WORKSPACES: &str = "export-all-workspaces";
pub const MENU_ID_ZOOM_STATUS: &str = "zoom-status";
pub const MENU_ID_ZOOM_IN: &str = "zoom-in";
pub const MENU_ID_ZOOM_OUT: &str = "zoom-out";
pub const MENU_ID_ZOOM_RESET: &str = "zoom-reset";
pub const MENU_ID_FONT_SETTINGS: &str = "font-settings";

/// `View` メニュー内の現在倍率表示項目を保持する共有状態。
pub struct ZoomMenuState<R: Runtime = tauri::Wry>(Mutex<Option<MenuItem<R>>>);

impl<R: Runtime> Default for ZoomMenuState<R> {
    fn default() -> Self {
        Self(Mutex::new(None))
    }
}

/// ズーム倍率の表示テキストを生成する（例: `1.1` → `"Zoom: 110%"`）。
pub fn format_zoom_label(scale_factor: f64) -> String {
    let percent = (scale_factor * 100.0).round() as i64;
    format!("Zoom: {percent}%")
}

/// ズーム倍率が有限数かつ許容範囲内（`0.5..=2.0`）であることを検証する。
pub fn validate_zoom_factor(scale_factor: f64) -> Result<f64, String> {
    if !scale_factor.is_finite() {
        return Err("Zoom factor must be a finite number".to_string());
    }
    if !(MIN_ZOOM_FACTOR..=MAX_ZOOM_FACTOR).contains(&scale_factor) {
        return Err(format!(
            "Zoom factor must be between {MIN_ZOOM_FACTOR} and {MAX_ZOOM_FACTOR}"
        ));
    }
    Ok(scale_factor)
}

/// メニューイベント ID を WebView へ通知するアクション ID へ変換する。
/// 未知 ID（標準メニュー項目・読み取り専用表示項目など）の場合は `None` を返す。
pub fn menu_id_to_action(id: &str) -> Option<&'static str> {
    match id {
        MENU_ID_ABOUT => Some(MENU_ID_ABOUT),
        MENU_ID_MANAGE_WORKSPACES => Some(MENU_ID_MANAGE_WORKSPACES),
        MENU_ID_IMPORT => Some(MENU_ID_IMPORT),
        MENU_ID_EXPORT => Some(MENU_ID_EXPORT),
        MENU_ID_EXPORT_ALL_WORKSPACES => Some(MENU_ID_EXPORT_ALL_WORKSPACES),
        MENU_ID_ZOOM_IN => Some(MENU_ID_ZOOM_IN),
        MENU_ID_ZOOM_OUT => Some(MENU_ID_ZOOM_OUT),
        MENU_ID_ZOOM_RESET => Some(MENU_ID_ZOOM_RESET),
        MENU_ID_FONT_SETTINGS => Some(MENU_ID_FONT_SETTINGS),
        _ => None,
    }
}

/// 英語固定ラベルの OS メニューバーを構築する。
/// `PredefinedMenuItem` にも明示的な英語ラベルを渡し、OS 言語による自動翻訳を避ける。
pub fn build_app_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<(Menu<R>, MenuItem<R>)> {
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

    let zoom_status = MenuItem::with_id(
        app,
        MENU_ID_ZOOM_STATUS,
        format_zoom_label(1.0),
        false,
        None::<&str>,
    )?;
    let zoom_in = MenuItem::with_id(app, MENU_ID_ZOOM_IN, "Zoom In", true, Some("CmdOrCtrl+="))?;
    let zoom_out =
        MenuItem::with_id(app, MENU_ID_ZOOM_OUT, "Zoom Out", true, Some("CmdOrCtrl+-"))?;
    let zoom_reset = MenuItem::with_id(
        app,
        MENU_ID_ZOOM_RESET,
        "Actual Size",
        true,
        Some("CmdOrCtrl+0"),
    )?;
    let font_settings = MenuItem::with_id(
        app,
        MENU_ID_FONT_SETTINGS,
        "Font Settings...",
        true,
        None::<&str>,
    )?;

    #[cfg(target_os = "macos")]
    let view_submenu = {
        let fullscreen = PredefinedMenuItem::fullscreen(app, Some("Enter Full Screen"))?;
        Submenu::with_items(
            app,
            "View",
            true,
            &[
                &zoom_status,
                &PredefinedMenuItem::separator(app)?,
                &zoom_in,
                &zoom_out,
                &zoom_reset,
                &PredefinedMenuItem::separator(app)?,
                &font_settings,
                &PredefinedMenuItem::separator(app)?,
                &fullscreen,
            ],
        )?
    };

    #[cfg(not(target_os = "macos"))]
    let view_submenu = Submenu::with_items(
        app,
        "View",
        true,
        &[
            &zoom_status,
            &PredefinedMenuItem::separator(app)?,
            &zoom_in,
            &zoom_out,
            &zoom_reset,
            &PredefinedMenuItem::separator(app)?,
            &font_settings,
        ],
    )?;
    menu.append(&view_submenu)?;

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

    Ok((menu, zoom_status))
}

/// WebView のズーム倍率を設定し、`View` メニュー内の現在倍率表示を更新する。
#[tauri::command]
pub fn window_set_zoom<R: Runtime>(
    window: WebviewWindow<R>,
    state: State<'_, ZoomMenuState<R>>,
    scale_factor: f64,
) -> Result<(), String> {
    let validated = validate_zoom_factor(scale_factor)?;
    window
        .set_zoom(validated)
        .map_err(|err| format!("Failed to set zoom: {err}"))?;
    if let Ok(guard) = state.0.lock() {
        if let Some(item) = guard.as_ref() {
            let _ = item.set_text(format_zoom_label(validated));
        }
    }
    Ok(())
}

/// アプリ起動時に OS メニューバーを設定し、カスタム項目のクリックイベントを WebView へ配信する。
pub fn setup_app_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let (menu, zoom_status) = build_app_menu(app)?;
    app.set_menu(menu)?;

    if let Some(state) = app.try_state::<ZoomMenuState<R>>() {
        if let Ok(mut guard) = state.0.lock() {
            *guard = Some(zoom_status);
        }
    }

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
        assert_eq!(menu_id_to_action(MENU_ID_ZOOM_IN), Some("zoom-in"));
        assert_eq!(menu_id_to_action(MENU_ID_ZOOM_OUT), Some("zoom-out"));
        assert_eq!(menu_id_to_action(MENU_ID_ZOOM_RESET), Some("zoom-reset"));
        assert_eq!(
            menu_id_to_action(MENU_ID_FONT_SETTINGS),
            Some("font-settings")
        );
    }

    #[test]
    fn returns_none_for_unknown_or_predefined_menu_ids() {
        assert_eq!(menu_id_to_action(""), None);
        assert_eq!(menu_id_to_action("quit"), None);
        assert_eq!(menu_id_to_action(MENU_ID_ZOOM_STATUS), None);
        assert_eq!(menu_id_to_action("unknown-action"), None);
    }

    #[test]
    fn formats_zoom_label_as_rounded_percentage() {
        assert_eq!(format_zoom_label(0.5), "Zoom: 50%");
        assert_eq!(format_zoom_label(1.0), "Zoom: 100%");
        assert_eq!(format_zoom_label(1.1), "Zoom: 110%");
        assert_eq!(format_zoom_label(1.25), "Zoom: 125%");
        assert_eq!(format_zoom_label(2.0), "Zoom: 200%");
    }

    #[test]
    fn validates_zoom_factor_bounds_and_finiteness() {
        assert_eq!(validate_zoom_factor(0.5), Ok(0.5));
        assert_eq!(validate_zoom_factor(1.0), Ok(1.0));
        assert_eq!(validate_zoom_factor(2.0), Ok(2.0));

        assert!(validate_zoom_factor(f64::NAN).is_err());
        assert!(validate_zoom_factor(f64::INFINITY).is_err());
        assert!(validate_zoom_factor(f64::NEG_INFINITY).is_err());
        assert!(validate_zoom_factor(0.49).is_err());
        assert!(validate_zoom_factor(2.01).is_err());
        assert!(validate_zoom_factor(-1.0).is_err());
    }
}
