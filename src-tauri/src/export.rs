use crate::storage::atomic_write;
use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::Deserialize;
use std::path::PathBuf;
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportFilePayload {
    pub file_name: String,
    pub data_base64: String,
}

fn validate_export_file_name(file_name: &str) -> Result<(), String> {
    if file_name.trim().is_empty()
        || file_name.contains("..")
        || file_name.contains('/')
        || file_name.contains('\\')
        || file_name.contains('\0')
        || file_name.chars().any(|c| c.is_control())
    {
        return Err("Invalid export file name".to_string());
    }
    Ok(())
}

#[tauri::command]
pub fn export_write_file(path: String, data_base64: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    if path.trim().is_empty() {
        return Err("Export path must not be empty".to_string());
    }
    let bytes = BASE64_STANDARD
        .decode(data_base64.as_bytes())
        .map_err(|e| format!("Failed to decode export data: {e}"))?;
    atomic_write(&target, &bytes, false)
}

#[tauri::command]
pub fn export_write_files_to_dir(
    dir_path: String,
    files: Vec<ExportFilePayload>,
) -> Result<(), String> {
    let base_dir = PathBuf::from(&dir_path);
    if dir_path.trim().is_empty() {
        return Err("Export directory must not be empty".to_string());
    }
    for file in files {
        validate_export_file_name(&file.file_name)?;
        let bytes = BASE64_STANDARD
            .decode(file.data_base64.as_bytes())
            .map_err(|e| format!("Failed to decode export file data: {e}"))?;
        let target = base_dir.join(&file.file_name);
        atomic_write(&target, &bytes, false)?;
    }
    Ok(())
}

/// http: / https: スキームの外部 URL のみシステムブラウザで開く。
#[tauri::command]
pub fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only http:// and https:// URLs are allowed".to_string());
    }
    app.opener()
        .open_url(trimmed, None::<&str>)
        .map_err(|e| format!("Failed to open external URL: {e}"))
}
