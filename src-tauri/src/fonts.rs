use std::collections::BTreeMap;

/// フォントファミリー名一覧から空文字・先頭 `.` の OS 内部フォントを除外し、
/// 大文字・小文字を区別しない重複除去および昇順ソートを行う。
pub(crate) fn normalize_font_families<I>(raw: I) -> Vec<String>
where
    I: IntoIterator<Item = String>,
{
    let mut by_lower: BTreeMap<String, String> = BTreeMap::new();
    for name in raw {
        let trimmed = name.trim();
        if trimmed.is_empty() || trimmed.starts_with('.') {
            continue;
        }
        let key = trimmed.to_lowercase();
        match by_lower.get(&key) {
            Some(existing) if existing.as_str() <= trimmed => {}
            _ => {
                by_lower.insert(key, trimmed.to_string());
            }
        }
    }
    by_lower.into_values().collect()
}

fn collect_system_font_families() -> Vec<String> {
    let mut db = fontdb::Database::new();
    db.load_system_fonts();
    let raw = db
        .faces()
        .flat_map(|face| face.families.iter().map(|(name, _)| name.clone()));
    normalize_font_families(raw)
}

/// OS にインストール済みのフォントファミリー名一覧を返す。
/// 起動中に追加されたフォントを再起動不要で反映するためプロセス内キャッシュは持たず、
/// UI / IPC スレッドをブロックしないよう `spawn_blocking` で実行する。
#[tauri::command]
pub async fn fonts_list_families() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(collect_system_font_families)
        .await
        .map_err(|err| format!("failed to list system fonts: {err}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_filters_empty_and_dot_prefixed_and_deduplicates_case_insensitively() {
        let input = vec![
            "".to_string(),
            "   ".to_string(),
            ".SF NS".to_string(),
            "  .AppleSystemUIFont".to_string(),
            "inter".to_string(),
            "Arial".to_string(),
            "Inter".to_string(),
            "  Courier New  ".to_string(),
            "arial".to_string(),
            "BIZ UDPGothic".to_string(),
        ];

        assert_eq!(
            normalize_font_families(input),
            vec!["Arial", "BIZ UDPGothic", "Courier New", "Inter"]
        );
    }

    #[test]
    fn collect_system_font_families_returns_normalized_list() {
        let families = collect_system_font_families();
        for name in &families {
            assert!(!name.trim().is_empty());
            assert!(!name.starts_with('.'));
        }
        let sorted = normalize_font_families(families.clone());
        assert_eq!(families, sorted);
    }
}
