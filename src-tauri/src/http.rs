use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use reqwest::header::{HeaderMap, HeaderName, HeaderValue, HOST};
use reqwest::redirect::Policy;
use reqwest::{Client, Method};
use serde::Serialize;
use std::time::Duration;
use tauri::State;
use url::Url;

const MAX_REDIRECTS: usize = 10;
const REQUEST_TIMEOUT_SECS: u64 = 60;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpResponsePayload {
    pub status: u16,
    pub status_text: String,
    pub headers: Vec<(String, String)>,
    pub body_base64: String,
}

pub struct HttpState {
    client: Client,
}

impl Default for HttpState {
    fn default() -> Self {
        let redirect_policy = Policy::custom(|attempt| {
            if attempt.previous().len() >= MAX_REDIRECTS {
                return attempt.error("Too many redirects");
            }
            match validate_byos_url(attempt.url().as_str()) {
                Ok(_) => attempt.follow(),
                Err(err) => attempt.error(err),
            }
        });
        let client = Client::builder()
            .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
            .redirect(redirect_policy)
            .build()
            .expect("failed to build reqwest client");
        Self { client }
    }
}

fn is_localhost_host(host: &str) -> bool {
    let normalized = host.to_ascii_lowercase();
    normalized == "localhost"
        || normalized == "127.0.0.1"
        || normalized == "[::1]"
        || normalized == "::1"
}

/// BYOS 接続先 URL のスキームを検証する（TS 側 validateByosUrl と同等の制約）。
/// 原則 `https:` のみ許可し、ローカル検証用途（localhost / 127.0.0.1 / [::1]）に限り `http:` を許可する。
pub fn validate_byos_url(raw_url: &str) -> Result<Url, String> {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        return Err("URL must not be empty".to_string());
    }
    let parsed = Url::parse(trimmed).map_err(|_| "Invalid URL format".to_string())?;
    match parsed.scheme() {
        "https" => Ok(parsed),
        "http" => {
            if let Some(host) = parsed.host_str() {
                if is_localhost_host(host) {
                    return Ok(parsed);
                }
            }
            Err(
                "URL must start with https:// (http:// is allowed only for localhost / 127.0.0.1 / [::1])"
                    .to_string(),
            )
        }
        scheme => Err(format!("Disallowed URL scheme ({scheme}:)")),
    }
}

#[tauri::command]
pub async fn http_request(
    state: State<'_, HttpState>,
    method: String,
    url: String,
    headers: Vec<(String, String)>,
    body_base64: Option<String>,
) -> Result<HttpResponsePayload, String> {
    let parsed_url = validate_byos_url(&url)?;
    let req_method = Method::from_bytes(method.trim().to_ascii_uppercase().as_bytes())
        .map_err(|_| format!("Invalid HTTP method: {method}"))?;

    let mut header_map = HeaderMap::new();
    for (name, value) in headers {
        let header_name = HeaderName::from_bytes(name.as_bytes())
            .map_err(|_| format!("Invalid header name: {name}"))?;
        // host ヘッダはクライアント側で URL から自動設定する
        if header_name == HOST {
            continue;
        }
        let header_value = HeaderValue::from_str(&value)
            .map_err(|_| format!("Invalid header value for {name}"))?;
        header_map.append(header_name, header_value);
    }

    let mut req = state.client.request(req_method, parsed_url).headers(header_map);
    if let Some(encoded) = body_base64 {
        let bytes = BASE64_STANDARD
            .decode(encoded.as_bytes())
            .map_err(|e| format!("Failed to decode request body: {e}"))?;
        req = req.body(bytes);
    }

    let response = req
        .send()
        .await
        .map_err(|e| format!("HTTP request failed: {e}"))?;

    let status = response.status();
    let status_code = status.as_u16();
    let status_text = status.canonical_reason().unwrap_or("").to_string();

    let mut response_headers = Vec::new();
    for (name, value) in response.headers() {
        if let Ok(val_str) = value.to_str() {
            response_headers.push((name.as_str().to_string(), val_str.to_string()));
        }
    }

    let body_bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed to read HTTP response body: {e}"))?;

    Ok(HttpResponsePayload {
        status: status_code,
        status_text,
        headers: response_headers,
        body_base64: BASE64_STANDARD.encode(&body_bytes),
    })
}

#[cfg(test)]
mod tests {
    use super::validate_byos_url;

    #[test]
    fn allows_https_urls() {
        assert!(validate_byos_url("https://gitlab.example.com/api/v4/projects").is_ok());
        assert!(validate_byos_url("https://s3.ap-northeast-1.amazonaws.com/bucket/key").is_ok());
    }

    #[test]
    fn allows_http_only_for_localhost() {
        assert!(validate_byos_url("http://localhost:9000/bucket/notes.json").is_ok());
        assert!(validate_byos_url("http://127.0.0.1:8080/api/v4").is_ok());
        assert!(validate_byos_url("http://[::1]:9000/test").is_ok());
        assert!(validate_byos_url("http://example.com/api").is_err());
        assert!(validate_byos_url("http://192.168.1.10/api").is_err());
    }

    #[test]
    fn rejects_disallowed_schemes_and_invalid_urls() {
        assert!(validate_byos_url("file:///etc/passwd").is_err());
        assert!(validate_byos_url("javascript:alert(1)").is_err());
        assert!(validate_byos_url("").is_err());
        assert!(validate_byos_url("not-a-url").is_err());
    }
}
