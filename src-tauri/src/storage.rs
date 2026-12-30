use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, State};

const SNAPSHOTS_DIR_NAME: &str = "snapshots";
const IMAGES_DIR_NAME: &str = "images";
const IMAGES_META_FILE_NAME: &str = "_meta.json";
const SETTINGS_FILE_NAME: &str = "settings.json";
const CREDENTIALS_FILE_NAME: &str = "credentials.json";

static TEMP_FILE_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Default)]
pub struct StorageState {
    pub image_meta_lock: Mutex<()>,
    pub kv_lock: Mutex<()>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageMetaEntry {
    pub id: String,
    pub mime_type: String,
    pub size_bytes: u64,
    pub last_accessed_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageGetPayload {
    pub data_base64: String,
    pub mime_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KvLoadPayload {
    pub settings: String,
    pub credentials: String,
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    Ok(dir)
}

/// 同一ディレクトリ内の一時ファイルへ書き出して fsync 後にアトミックに置換する。
pub fn atomic_write(path: &Path, bytes: &[u8], secret: bool) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| "Target path has no parent directory".to_string())?;
    fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent dir: {e}"))?;

    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file");
    let seq = TEMP_FILE_SEQ.fetch_add(1, Ordering::Relaxed);
    let pid = std::process::id();
    let tmp_path = parent.join(format!(".{file_name}.{pid}.{seq}.tmp"));

    let write_res = (|| -> Result<(), String> {
        let mut file = {
            #[cfg(unix)]
            if secret {
                use std::os::unix::fs::OpenOptionsExt;
                fs::OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .mode(0o600)
                    .open(&tmp_path)
                    .map_err(|e| format!("Failed to create temp file: {e}"))?
            } else {
                File::create(&tmp_path)
                    .map_err(|e| format!("Failed to create temp file: {e}"))?
            }
            #[cfg(not(unix))]
            {
                let _ = secret;
                File::create(&tmp_path)
                    .map_err(|e| format!("Failed to create temp file: {e}"))?
            }
        };

        file.write_all(bytes)
            .map_err(|e| format!("Failed to write temp file: {e}"))?;
        file.sync_all()
            .map_err(|e| format!("Failed to sync temp file: {e}"))?;
        drop(file);

        fs::rename(&tmp_path, path)
            .map_err(|e| format!("Failed to replace target file atomically: {e}"))?;

        #[cfg(unix)]
        if secret {
            use std::os::unix::fs::PermissionsExt;
            let perms = fs::Permissions::from_mode(0o600);
            fs::set_permissions(path, perms)
                .map_err(|e| format!("Failed to set file permissions: {e}"))?;
        }

        Ok(())
    })();

    if write_res.is_err() {
        let _ = fs::remove_file(&tmp_path);
    }

    let _ = secret;
    write_res
}

fn sha256_short_hex(input: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    let digest = hasher.finalize();
    let mut out = String::with_capacity(16);
    for b in digest.iter().take(8) {
        out.push_str(&format!("{b:02x}"));
    }
    out
}

fn validate_no_traversal(value: &str, label: &str) -> Result<(), String> {
    if value.trim().is_empty() {
        return Err(format!("{label} must not be empty"));
    }
    if value.contains("..")
        || value.contains('/')
        || value.contains('\\')
        || value.contains('\0')
        || value.chars().any(|c| c.is_control())
    {
        return Err(format!("Invalid characters in {label}"));
    }
    Ok(())
}

/// スナップショットキーから安全なファイル名（`<workspaceId>__<sha256短縮>.json`）を生成する。
pub fn snapshot_file_name(key: &str) -> Result<String, String> {
    if key.trim().is_empty() || key.contains('\0') || key.chars().any(|c| c.is_control()) {
        return Err("Invalid snapshot key".to_string());
    }
    if key.contains("..") || key.contains('\\') {
        return Err("Path traversal detected in snapshot key".to_string());
    }

    let raw_prefix = if let Some(rest) = key.strip_prefix("local:") {
        validate_no_traversal(rest, "workspace id")?;
        rest
    } else if let Some(last_segment) = key.split(':').next_back() {
        last_segment.split('/').next().unwrap_or("remote")
    } else {
        "snapshot"
    };

    let sanitized: String = raw_prefix
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .take(48)
        .collect();
    let prefix = if sanitized.is_empty() {
        "workspace"
    } else {
        sanitized.as_str()
    };
    let hash = sha256_short_hex(key);
    Ok(format!("{prefix}__{hash}.json"))
}

/// 画像 ID の安全性を検証し、バイナリファイル名を返す。
pub fn image_file_name(image_id: &str) -> Result<String, String> {
    validate_no_traversal(image_id, "image id")?;
    if !image_id
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
    {
        return Err("Image id contains disallowed characters".to_string());
    }
    Ok(format!("{image_id}.bin"))
}

fn read_images_meta(images_dir: &Path) -> BTreeMap<String, ImageMetaEntry> {
    let meta_path = images_dir.join(IMAGES_META_FILE_NAME);
    match fs::read_to_string(meta_path) {
        Ok(raw) => serde_json::from_str(&raw).unwrap_or_default(),
        Err(_) => BTreeMap::new(),
    }
}

fn write_images_meta(
    images_dir: &Path,
    meta: &BTreeMap<String, ImageMetaEntry>,
) -> Result<(), String> {
    let json = serde_json::to_vec(meta)
        .map_err(|e| format!("Failed to serialize image metadata: {e}"))?;
    atomic_write(&images_dir.join(IMAGES_META_FILE_NAME), &json, false)
}

#[tauri::command]
pub fn snapshot_load(app: AppHandle, key: String) -> Result<Option<String>, String> {
    let file_name = snapshot_file_name(&key)?;
    let path = app_data_dir(&app)?.join(SNAPSHOTS_DIR_NAME).join(file_name);
    if !path.exists() {
        return Ok(None);
    }
    let content =
        fs::read_to_string(&path).map_err(|e| format!("Failed to read snapshot file: {e}"))?;
    Ok(Some(content))
}

#[tauri::command]
pub fn snapshot_save(app: AppHandle, key: String, content: String) -> Result<(), String> {
    let file_name = snapshot_file_name(&key)?;
    let path = app_data_dir(&app)?.join(SNAPSHOTS_DIR_NAME).join(file_name);
    atomic_write(&path, content.as_bytes(), false)
}

#[tauri::command]
pub fn snapshot_clear(app: AppHandle, key: String) -> Result<(), String> {
    let file_name = snapshot_file_name(&key)?;
    let path = app_data_dir(&app)?.join(SNAPSHOTS_DIR_NAME).join(file_name);
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Failed to delete snapshot file: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn image_get(
    app: AppHandle,
    state: State<'_, StorageState>,
    image_id: String,
) -> Result<Option<ImageGetPayload>, String> {
    let file_name = image_file_name(&image_id)?;
    let images_dir = app_data_dir(&app)?.join(IMAGES_DIR_NAME);
    let path = images_dir.join(file_name);
    if !path.exists() {
        return Ok(None);
    }
    let bytes = fs::read(&path).map_err(|e| format!("Failed to read image file: {e}"))?;
    let mime_type = {
        let _guard = state
            .image_meta_lock
            .lock()
            .map_err(|_| "Image metadata lock poisoned".to_string())?;
        let mut meta = read_images_meta(&images_dir);
        let entry = meta.entry(image_id.clone()).or_insert_with(|| ImageMetaEntry {
            id: image_id.clone(),
            mime_type: "image/webp".to_string(),
            size_bytes: bytes.len() as u64,
            last_accessed_at: now_millis(),
        });
        entry.last_accessed_at = now_millis();
        entry.size_bytes = bytes.len() as u64;
        let mime = entry.mime_type.clone();
        let _ = write_images_meta(&images_dir, &meta);
        mime
    };
    Ok(Some(ImageGetPayload {
        data_base64: BASE64_STANDARD.encode(&bytes),
        mime_type,
    }))
}

#[tauri::command]
pub fn image_save(
    app: AppHandle,
    state: State<'_, StorageState>,
    image_id: String,
    data_base64: String,
    mime_type: String,
) -> Result<(), String> {
    let file_name = image_file_name(&image_id)?;
    let bytes = BASE64_STANDARD
        .decode(data_base64.as_bytes())
        .map_err(|e| format!("Failed to decode image data: {e}"))?;
    let images_dir = app_data_dir(&app)?.join(IMAGES_DIR_NAME);
    let path = images_dir.join(file_name);
    atomic_write(&path, &bytes, false)?;

    let _guard = state
        .image_meta_lock
        .lock()
        .map_err(|_| "Image metadata lock poisoned".to_string())?;
    let mut meta = read_images_meta(&images_dir);
    let normalized_mime = if mime_type.trim().is_empty() {
        "image/webp".to_string()
    } else {
        mime_type.trim().to_string()
    };
    meta.insert(
        image_id.clone(),
        ImageMetaEntry {
            id: image_id,
            mime_type: normalized_mime,
            size_bytes: bytes.len() as u64,
            last_accessed_at: now_millis(),
        },
    );
    write_images_meta(&images_dir, &meta)
}

#[tauri::command]
pub fn image_delete(
    app: AppHandle,
    state: State<'_, StorageState>,
    image_id: String,
) -> Result<(), String> {
    let file_name = image_file_name(&image_id)?;
    let images_dir = app_data_dir(&app)?.join(IMAGES_DIR_NAME);
    let path = images_dir.join(file_name);
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Failed to delete image file: {e}"))?;
    }

    let _guard = state
        .image_meta_lock
        .lock()
        .map_err(|_| "Image metadata lock poisoned".to_string())?;
    let mut meta = read_images_meta(&images_dir);
    if meta.remove(&image_id).is_some() {
        write_images_meta(&images_dir, &meta)?;
    }
    Ok(())
}

#[tauri::command]
pub fn image_list_ids(
    app: AppHandle,
    state: State<'_, StorageState>,
) -> Result<Vec<String>, String> {
    let images_dir = app_data_dir(&app)?.join(IMAGES_DIR_NAME);
    let _guard = state
        .image_meta_lock
        .lock()
        .map_err(|_| "Image metadata lock poisoned".to_string())?;
    let meta = read_images_meta(&images_dir);
    Ok(meta.keys().cloned().collect())
}

#[tauri::command]
pub fn image_get_meta(
    app: AppHandle,
    state: State<'_, StorageState>,
) -> Result<Vec<ImageMetaEntry>, String> {
    let images_dir = app_data_dir(&app)?.join(IMAGES_DIR_NAME);
    let _guard = state
        .image_meta_lock
        .lock()
        .map_err(|_| "Image metadata lock poisoned".to_string())?;
    let meta = read_images_meta(&images_dir);
    Ok(meta.into_values().collect())
}

#[tauri::command]
pub fn kv_load_all(
    app: AppHandle,
    state: State<'_, StorageState>,
) -> Result<KvLoadPayload, String> {
    let _guard = state
        .kv_lock
        .lock()
        .map_err(|_| "KV store lock poisoned".to_string())?;
    let dir = app_data_dir(&app)?;
    let settings = fs::read_to_string(dir.join(SETTINGS_FILE_NAME)).unwrap_or_else(|_| "{}".to_string());
    let credentials =
        fs::read_to_string(dir.join(CREDENTIALS_FILE_NAME)).unwrap_or_else(|_| "{}".to_string());
    Ok(KvLoadPayload {
        settings,
        credentials,
    })
}

#[tauri::command]
pub fn kv_save_settings(
    app: AppHandle,
    state: State<'_, StorageState>,
    content: String,
) -> Result<(), String> {
    let _guard = state
        .kv_lock
        .lock()
        .map_err(|_| "KV store lock poisoned".to_string())?;
    let path = app_data_dir(&app)?.join(SETTINGS_FILE_NAME);
    atomic_write(&path, content.as_bytes(), false)
}

#[tauri::command]
pub fn kv_save_credentials(
    app: AppHandle,
    state: State<'_, StorageState>,
    content: String,
) -> Result<(), String> {
    let _guard = state
        .kv_lock
        .lock()
        .map_err(|_| "KV store lock poisoned".to_string())?;
    let path = app_data_dir(&app)?.join(CREDENTIALS_FILE_NAME);
    atomic_write(&path, content.as_bytes(), true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snapshot_file_name_sanitizes_and_rejects_traversal() {
        let ok = snapshot_file_name("local:ws-01").unwrap();
        assert!(ok.starts_with("ws-01__") && ok.ends_with(".json"));
        assert!(snapshot_file_name("local:../evil").is_err());
        assert!(snapshot_file_name("local:a/b").is_err());
        assert!(snapshot_file_name("").is_err());
    }

    #[test]
    fn image_file_name_rejects_traversal() {
        assert_eq!(image_file_name("img_123-abc.webp").unwrap(), "img_123-abc.webp.bin");
        assert!(image_file_name("../secret").is_err());
        assert!(image_file_name("sub/img").is_err());
        assert!(image_file_name("sub\\img").is_err());
    }
}
