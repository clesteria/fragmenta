use crate::storage::atomic_write;
use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::Deserialize;
use std::path::PathBuf;
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;
use url::Url;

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

fn validate_external_http_url(raw_url: &str) -> Result<Url, String> {
    let trimmed = raw_url.trim();
    let parsed = Url::parse(trimmed).map_err(|_| "Invalid external URL".to_string())?;
    match parsed.scheme() {
        "http" | "https" => Ok(parsed),
        _ => Err("Only http:// and https:// URLs are allowed".to_string()),
    }
}

/// http: / https: スキームの外部 URL のみシステムブラウザで開く。
#[tauri::command]
pub fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    let parsed = validate_external_http_url(&url)?;
    app.opener()
        .open_url(parsed.as_str(), None::<&str>)
        .map_err(|e| format!("Failed to open external URL: {e}"))
}

#[cfg(test)]
mod tests {
    use super::validate_external_http_url;

    #[test]
    fn allows_http_and_https_case_insensitively() {
        assert_eq!(
            validate_external_http_url("https://example.com/path")
                .unwrap()
                .as_str(),
            "https://example.com/path"
        );
        assert_eq!(
            validate_external_http_url("  HTTP://EXAMPLE.COM/test ")
                .unwrap()
                .as_str(),
            "http://example.com/test"
        );
    }

    #[test]
    fn rejects_disallowed_schemes_and_invalid_urls() {
        assert!(validate_external_http_url("javascript:alert(1)").is_err());
        assert!(validate_external_http_url("file:///etc/passwd").is_err());
        assert!(validate_external_http_url("https://").is_err());
        assert!(validate_external_http_url("not a url").is_err());
    }
}
