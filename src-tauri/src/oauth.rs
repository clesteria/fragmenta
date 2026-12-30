use crate::http::validate_byos_url;
use serde::Serialize;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;
use url::Url;

const DEFAULT_TIMEOUT_SECS: u64 = 300;
const MAX_TIMEOUT_SECS: u64 = 600;
const MAX_REQUEST_BYTES: usize = 8192;
const POLL_INTERVAL: Duration = Duration::from_millis(50);
const CANCEL_WAIT_TIMEOUT: Duration = Duration::from_secs(2);

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthCallbackPayload {
    pub code: Option<String>,
    pub state: Option<String>,
    pub error: Option<String>,
    pub error_description: Option<String>,
}

struct ActiveLoopback {
    cancel: Arc<AtomicBool>,
    done: Arc<(Mutex<bool>, Condvar)>,
}

#[derive(Default)]
pub struct OAuthState {
    active: Mutex<Option<ActiveLoopback>>,
}

impl OAuthState {
    fn cancel_and_wait(&self) {
        let prev = {
            let mut guard = self.active.lock().unwrap_or_else(|e| e.into_inner());
            guard.take()
        };
        if let Some(active) = prev {
            active.cancel.store(true, Ordering::SeqCst);
            let (lock, cvar) = &*active.done;
            let guard = lock.lock().unwrap_or_else(|e| e.into_inner());
            let _ = cvar.wait_timeout_while(guard, CANCEL_WAIT_TIMEOUT, |finished| !*finished);
        }
    }

    fn cancel_only(&self) {
        let guard = self.active.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(active) = guard.as_ref() {
            active.cancel.store(true, Ordering::SeqCst);
        }
    }

    fn register(&self, cancel: Arc<AtomicBool>, done: Arc<(Mutex<bool>, Condvar)>) {
        let mut guard = self.active.lock().unwrap_or_else(|e| e.into_inner());
        *guard = Some(ActiveLoopback { cancel, done });
    }

    fn clear_if_matches(&self, target: &Arc<AtomicBool>) {
        let mut guard = self.active.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(active) = guard.as_ref() {
            if Arc::ptr_eq(&active.cancel, target) {
                guard.take();
            }
        }
    }
}

fn validate_expected_path(path: &str) -> Result<String, String> {
    let trimmed = path.trim();
    if trimmed.is_empty()
        || !trimmed.starts_with('/')
        || trimmed.contains('?')
        || trimmed.contains('#')
        || trimmed.chars().any(|c| c.is_control() || c.is_whitespace())
    {
        return Err("Invalid OAuth callback path".to_string());
    }
    Ok(trimmed.to_string())
}

fn write_http_response(stream: &mut TcpStream, status: &str, content_type: &str, body: &str) {
    let response = format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: {content_type}\r\n\
         Content-Length: {}\r\n\
         Cache-Control: no-store\r\n\
         Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'\r\n\
         Connection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

fn build_callback_html(succeeded: bool) -> &'static str {
    if succeeded {
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Fragmenta</title>\
<style>body{font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a}main{max-width:420px;padding:24px;text-align:center}h1{font-size:18px;margin:0 0 8px}p{font-size:14px;color:#475569;margin:0}</style>\
</head><body><main><h1>Authentication complete</h1><p>You can close this window and return to Fragmenta.</p></main></body></html>"
    } else {
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Fragmenta</title>\
<style>body{font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a}main{max-width:420px;padding:24px;text-align:center}h1{font-size:18px;margin:0 0 8px}p{font-size:14px;color:#475569;margin:0}</style>\
</head><body><main><h1>Authentication failed</h1><p>You can close this window and return to Fragmenta.</p></main></body></html>"
    }
}

fn parse_request_target(raw_request: &str) -> Option<&str> {
    let first_line = raw_request.lines().next()?;
    let mut parts = first_line.split_whitespace();
    let method = parts.next()?;
    let target = parts.next()?;
    if method != "GET" {
        return None;
    }
    Some(target)
}

fn handle_incoming_connection(
    mut stream: TcpStream,
    expected_path: &str,
) -> Option<OAuthCallbackPayload> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));

    let mut buffer = [0u8; MAX_REQUEST_BYTES];
    let bytes_read = match stream.read(&mut buffer) {
        Ok(n) if n > 0 => n,
        _ => return None,
    };
    let raw_request = String::from_utf8_lossy(&buffer[..bytes_read]);
    let target = match parse_request_target(&raw_request) {
        Some(t) => t,
        None => {
            write_http_response(
                &mut stream,
                "405 Method Not Allowed",
                "text/plain; charset=utf-8",
                "Method Not Allowed",
            );
            return None;
        }
    };

    let full_url = match Url::parse(&format!("http://127.0.0.1{target}")) {
        Ok(u) => u,
        Err(_) => {
            write_http_response(
                &mut stream,
                "400 Bad Request",
                "text/plain; charset=utf-8",
                "Bad Request",
            );
            return None;
        }
    };

    if full_url.path() != expected_path {
        write_http_response(
            &mut stream,
            "404 Not Found",
            "text/plain; charset=utf-8",
            "Not Found",
        );
        return None;
    }

    let mut code = None;
    let mut state = None;
    let mut error = None;
    let mut error_description = None;
    for (k, v) in full_url.query_pairs() {
        match k.as_ref() {
            "code" => code = Some(v.into_owned()),
            "state" => state = Some(v.into_owned()),
            "error" => error = Some(v.into_owned()),
            "error_description" => error_description = Some(v.into_owned()),
            _ => {}
        }
    }

    if code.is_none() && error.is_none() {
        write_http_response(
            &mut stream,
            "400 Bad Request",
            "text/html; charset=utf-8",
            build_callback_html(false),
        );
        return None;
    }

    let succeeded = error.is_none() && code.is_some();
    write_http_response(
        &mut stream,
        "200 OK",
        "text/html; charset=utf-8",
        build_callback_html(succeeded),
    );

    Some(OAuthCallbackPayload {
        code,
        state,
        error,
        error_description,
    })
}

fn wait_for_callback_loop(
    listener: TcpListener,
    expected_path: &str,
    cancel: &AtomicBool,
    timeout: Duration,
) -> Result<OAuthCallbackPayload, String> {
    let start = Instant::now();
    loop {
        if cancel.load(Ordering::SeqCst) {
            return Err("OAUTH_CANCELLED".to_string());
        }
        if start.elapsed() >= timeout {
            return Err("OAUTH_TIMEOUT".to_string());
        }
        match listener.accept() {
            Ok((stream, _addr)) => {
                if let Some(payload) = handle_incoming_connection(stream, expected_path) {
                    return Ok(payload);
                }
            }
            Err(err) if err.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(POLL_INTERVAL);
            }
            Err(err) => {
                return Err(format!("Failed to accept OAuth callback: {err}"));
            }
        }
    }
}

/// 進行中の OAuth ループバック待ち受けをキャンセルし、ポート解放を促す。
#[tauri::command]
pub fn oauth_cancel_loopback(state: State<'_, OAuthState>) {
    state.cancel_only();
}

/// ループバック一時サーバーを起動し、システムブラウザで認可 URL を開いた上でコールバックを待機する。
#[tauri::command]
pub async fn oauth_start_loopback_login(
    app: AppHandle,
    state: State<'_, OAuthState>,
    authorize_url: String,
    port: u16,
    expected_path: String,
    timeout_secs: Option<u64>,
) -> Result<OAuthCallbackPayload, String> {
    if port < 1024 {
        return Err("OAuth loopback port must be >= 1024".to_string());
    }
    let validated_path = validate_expected_path(&expected_path)?;
    let parsed_authorize = validate_byos_url(&authorize_url)?;
    let normalized_authorize = parsed_authorize.to_string();

    // 既存の待ち受けがある場合は停止してポート解放を完了させる
    state.cancel_and_wait();

    let listener = TcpListener::bind(("127.0.0.1", port))
        .map_err(|e| format!("Failed to bind OAuth loopback port {port}: {e}"))?;
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Failed to configure OAuth loopback listener: {e}"))?;

    let cancel = Arc::new(AtomicBool::new(false));
    let done = Arc::new((Mutex::new(false), Condvar::new()));
    state.register(Arc::clone(&cancel), Arc::clone(&done));

    // バインド完了後にシステムブラウザを開くことでコールバック取りこぼしを防ぐ
    if let Err(err) = app.opener().open_url(&normalized_authorize, None::<&str>) {
        state.clear_if_matches(&cancel);
        let (lock, cvar) = &*done;
        if let Ok(mut finished) = lock.lock() {
            *finished = true;
            cvar.notify_all();
        }
        return Err(format!("Failed to open browser for OAuth login: {err}"));
    }

    let timeout = Duration::from_secs(timeout_secs.unwrap_or(DEFAULT_TIMEOUT_SECS).clamp(1, MAX_TIMEOUT_SECS));
    let cancel_for_task = Arc::clone(&cancel);
    let done_for_task = Arc::clone(&done);

    let result = tauri::async_runtime::spawn_blocking(move || {
        let res = wait_for_callback_loop(listener, &validated_path, &cancel_for_task, timeout);
        let (lock, cvar) = &*done_for_task;
        if let Ok(mut finished) = lock.lock() {
            *finished = true;
            cvar.notify_all();
        }
        res
    })
    .await
    .map_err(|e| format!("OAuth loopback task failed: {e}"))?;

    state.clear_if_matches(&cancel);
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpStream;

    fn send_get(port: u16, path_and_query: &str) -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).expect("connect failed");
        let req = format!("GET {path_and_query} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n\r\n");
        stream.write_all(req.as_bytes()).expect("write failed");
        let mut resp = String::new();
        stream.read_to_string(&mut resp).expect("read failed");
        resp
    }

    #[test]
    fn receives_code_and_ignores_unrelated_paths() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind failed");
        let port = listener.local_addr().unwrap().port();
        listener.set_nonblocking(true).unwrap();
        let cancel = Arc::new(AtomicBool::new(false));
        let cancel_clone = Arc::clone(&cancel);

        let handle = std::thread::spawn(move || {
            wait_for_callback_loop(listener, "/callback", &cancel_clone, Duration::from_secs(5))
        });

        let favicon_resp = send_get(port, "/favicon.ico");
        assert!(favicon_resp.starts_with("HTTP/1.1 404 Not Found"));

        let callback_resp = send_get(port, "/callback?code=secret-code-123&state=state-xyz");
        assert!(callback_resp.starts_with("HTTP/1.1 200 OK"));
        assert!(callback_resp.contains("Authentication complete"));
        assert!(!callback_resp.contains("secret-code-123"));
        assert!(!callback_resp.contains("state-xyz"));

        let payload = handle.join().unwrap().expect("expected callback payload");
        assert_eq!(
            payload,
            OAuthCallbackPayload {
                code: Some("secret-code-123".to_string()),
                state: Some("state-xyz".to_string()),
                error: None,
                error_description: None,
            }
        );
    }

    #[test]
    fn receives_oauth_error_without_leaking_error_text_in_html() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind failed");
        let port = listener.local_addr().unwrap().port();
        listener.set_nonblocking(true).unwrap();
        let cancel = Arc::new(AtomicBool::new(false));
        let cancel_clone = Arc::clone(&cancel);

        let handle = std::thread::spawn(move || {
            wait_for_callback_loop(listener, "/callback", &cancel_clone, Duration::from_secs(5))
        });

        let resp = send_get(
            port,
            "/callback?error=access_denied&error_description=User%20denied%20<script>",
        );
        assert!(resp.starts_with("HTTP/1.1 200 OK"));
        assert!(resp.contains("Authentication failed"));
        assert!(!resp.contains("<script>"));
        assert!(!resp.contains("access_denied"));

        let payload = handle.join().unwrap().expect("expected error payload");
        assert_eq!(payload.error.as_deref(), Some("access_denied"));
        assert_eq!(
            payload.error_description.as_deref(),
            Some("User denied <script>")
        );
    }

    #[test]
    fn stops_and_releases_port_when_cancelled() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).expect("bind failed");
        let port = listener.local_addr().unwrap().port();
        listener.set_nonblocking(true).unwrap();
        let cancel = Arc::new(AtomicBool::new(false));
        let cancel_clone = Arc::clone(&cancel);

        let handle = std::thread::spawn(move || {
            wait_for_callback_loop(listener, "/callback", &cancel_clone, Duration::from_secs(5))
        });

        std::thread::sleep(Duration::from_millis(80));
        cancel.store(true, Ordering::SeqCst);
        let result = handle.join().unwrap();
        assert_eq!(result, Err("OAUTH_CANCELLED".to_string()));

        // ソケットが解放され、同じポートに再バインドできること
        let rebound = TcpListener::bind(("127.0.0.1", port));
        assert!(rebound.is_ok());
    }
}
