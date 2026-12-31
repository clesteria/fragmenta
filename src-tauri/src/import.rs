use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::Serialize;
use std::fs::File;
use std::io::Read;
use std::path::Path;
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

/// OS メニュー経由インポートのファイルサイズ上限（100 MiB）。
/// `src/domain/importData.ts` の `MAX_IMPORT_GZ_COMPRESSED_BYTES` と一致させる。
pub const MAX_IMPORT_FILE_BYTES: u64 = 100 * 1024 * 1024;

const DEFAULT_IMPORT_FILE_NAME: &str = "import.json.gz";

pub const ERR_IMPORT_INVALID_PATH: &str = "IMPORT_INVALID_PATH";
pub const ERR_IMPORT_NOT_REGULAR_FILE: &str = "IMPORT_NOT_REGULAR_FILE";
pub const ERR_IMPORT_FILE_TOO_LARGE: &str = "IMPORT_FILE_TOO_LARGE";
pub const ERR_IMPORT_READ_FAILED: &str = "IMPORT_READ_FAILED";

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportFilePayload {
    pub file_name: String,
    pub data_base64: String,
}

fn read_import_file_from_path_with_limit(
    path: &Path,
    max_bytes: u64,
) -> Result<ImportFilePayload, String> {
    if path.as_os_str().is_empty() || path.to_string_lossy().trim().is_empty() {
        return Err(ERR_IMPORT_INVALID_PATH.to_string());
    }

    let file = File::open(path).map_err(|_| ERR_IMPORT_READ_FAILED.to_string())?;
    let metadata = file
        .metadata()
        .map_err(|_| ERR_IMPORT_READ_FAILED.to_string())?;

    if !metadata.is_file() {
        return Err(ERR_IMPORT_NOT_REGULAR_FILE.to_string());
    }

    if metadata.len() > max_bytes {
        return Err(ERR_IMPORT_FILE_TOO_LARGE.to_string());
    }

    // TOCTOU 対策として、読み込みバイト数自体にも上限をかける
    let mut bytes = Vec::new();
    let mut reader = file.take(max_bytes.saturating_add(1));
    reader
        .read_to_end(&mut bytes)
        .map_err(|_| ERR_IMPORT_READ_FAILED.to_string())?;

    if bytes.len() as u64 > max_bytes {
        return Err(ERR_IMPORT_FILE_TOO_LARGE.to_string());
    }

    let file_name = path
        .file_name()
        .map(|name| name.to_string_lossy().to_string())
        .filter(|name| !name.trim().is_empty())
        .unwrap_or_else(|| DEFAULT_IMPORT_FILE_NAME.to_string());

    Ok(ImportFilePayload {
        file_name,
        data_base64: BASE64_STANDARD.encode(&bytes),
    })
}

/// 指定されたパスの通常ファイルを検証・読み込み、生バイト列を Base64 文字列で返す。
pub fn read_import_file_from_path(path: &Path) -> Result<ImportFilePayload, String> {
    read_import_file_from_path_with_limit(path, MAX_IMPORT_FILE_BYTES)
}

/// OS のファイル選択ダイアログを開き、選択されたファイルを検証・読み込みして返す。
/// キャンセル時は `Ok(None)` を返す。
#[tauri::command]
pub async fn import_pick_and_read_file(
    app: AppHandle,
) -> Result<Option<ImportFilePayload>, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    app.dialog()
        .file()
        .add_filter("Fragmenta Export", &["gz", "json"])
        .pick_file(move |picked| {
            let _ = tx.send(picked);
        });

    let picked = tauri::async_runtime::spawn_blocking(move || rx.recv())
        .await
        .map_err(|_| ERR_IMPORT_READ_FAILED.to_string())?
        .map_err(|_| ERR_IMPORT_READ_FAILED.to_string())?;

    let Some(file_path) = picked else {
        return Ok(None);
    };

    let path = file_path
        .into_path()
        .map_err(|_| ERR_IMPORT_INVALID_PATH.to_string())?;

    let payload = tauri::async_runtime::spawn_blocking(move || read_import_file_from_path(&path))
        .await
        .map_err(|_| ERR_IMPORT_READ_FAILED.to_string())??;

    Ok(Some(payload))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::io::Write;
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn create_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "fragmenta_import_test_{label}_{}_{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn rejects_empty_and_whitespace_paths() {
        assert_eq!(
            read_import_file_from_path(Path::new("")),
            Err(ERR_IMPORT_INVALID_PATH.to_string())
        );
        assert_eq!(
            read_import_file_from_path(Path::new("   ")),
            Err(ERR_IMPORT_INVALID_PATH.to_string())
        );
    }

    #[test]
    fn rejects_nonexistent_file() {
        let dir = create_temp_dir("missing");
        let missing = dir.join("nope.json");
        let result = read_import_file_from_path(&missing);
        let _ = fs::remove_dir_all(&dir);
        assert_eq!(result, Err(ERR_IMPORT_READ_FAILED.to_string()));
    }

    #[test]
    fn rejects_directory() {
        let dir = create_temp_dir("dir");
        let result = read_import_file_from_path(&dir);
        let _ = fs::remove_dir_all(&dir);
        assert_eq!(result, Err(ERR_IMPORT_NOT_REGULAR_FILE.to_string()));
    }

    #[test]
    fn rejects_file_larger_than_limit() {
        let dir = create_temp_dir("too_large");
        let file_path = dir.join("oversized.json");
        let file = File::create(&file_path).unwrap();
        file.set_len(MAX_IMPORT_FILE_BYTES + 1).unwrap();
        drop(file);

        let result = read_import_file_from_path(&file_path);
        let _ = fs::remove_dir_all(&dir);
        assert_eq!(result, Err(ERR_IMPORT_FILE_TOO_LARGE.to_string()));
    }

    #[test]
    fn reads_valid_json_file_as_base64() {
        let dir = create_temp_dir("valid_json");
        let file_path = dir.join("workspace.json");
        let content = br#"{"hello":"world"}"#;
        let mut file = File::create(&file_path).unwrap();
        file.write_all(content).unwrap();
        drop(file);

        let payload = read_import_file_from_path(&file_path).unwrap();
        let _ = fs::remove_dir_all(&dir);
        assert_eq!(payload.file_name, "workspace.json");
        assert_eq!(
            BASE64_STANDARD.decode(&payload.data_base64).unwrap(),
            content
        );
    }

    #[test]
    fn reads_binary_gzip_bytes_without_utf8_decoding() {
        let dir = create_temp_dir("valid_gz");
        let file_path = dir.join("backup.json.gz");
        let binary: &[u8] = &[0x1f, 0x8b, 0x08, 0x00, 0xff, 0xfe, 0x80, 0x01];
        let mut file = File::create(&file_path).unwrap();
        file.write_all(binary).unwrap();
        drop(file);

        let payload = read_import_file_from_path(&file_path).unwrap();
        let _ = fs::remove_dir_all(&dir);
        assert_eq!(payload.file_name, "backup.json.gz");
        assert_eq!(
            BASE64_STANDARD.decode(&payload.data_base64).unwrap(),
            binary
        );
    }
}
