use serde::Serialize;
use std::collections::HashMap;
use std::io::Write;
use std::process::{Command, Stdio};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpResponse {
    pub status: u16,
    pub body: String,
}

fn escape_curl_val(s: &str) -> String {
    s.replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\r', "")
        .replace('\n', "")
}

/// Native HTTP POST/GET proxy via Windows built-in curl.exe (CREATE_NO_WINDOW).
/// Bypasses WebView2 CORS completely (enabling NVIDIA NIM, Cloudflare Workers AI,
/// Ollama, Anthropic, OpenRouter, Gemini, etc.) with zero extra Rust crates.
/// Headers (including API keys) are passed strictly via stdin (`-K -`), never argv.
pub fn request(
    method: &str,
    url: &str,
    headers: HashMap<String, String>,
    body: Option<String>,
    timeout_sec: u64,
) -> Result<HttpResponse, String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return Err("Only http:// and https:// URLs are allowed".into());
    }

    let mut cfg = String::new();
    cfg.push_str(&format!("url = \"{}\"\n", escape_curl_val(url)));
    cfg.push_str(&format!("request = \"{}\"\n", escape_curl_val(method)));
    cfg.push_str(&format!("max-time = {}\n", timeout_sec.clamp(5, 60)));
    cfg.push_str("silent\n");
    cfg.push_str("show-error\n");
    for (k, v) in headers {
        cfg.push_str(&format!(
            "header = \"{}: {}\"\n",
            escape_curl_val(&k),
            escape_curl_val(&v)
        ));
    }
    cfg.push_str("write-out = \"\\n__KALA_HTTP_STATUS__%{http_code}\"\n");

    let temp_body_path = if let Some(payload) = body {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let p = std::env::temp_dir().join(format!("kala_ai_{}_{}.json", std::process::id(), nanos));
        std::fs::write(&p, payload.as_bytes()).map_err(|e| format!("Failed writing payload: {e}"))?;
        cfg.push_str(&format!(
            "data-binary = \"@{}\"\n",
            escape_curl_val(&p.to_string_lossy())
        ));
        Some(p)
    } else {
        None
    };

    let mut cmd = Command::new(if cfg!(windows) { "curl.exe" } else { "curl" });
    cmd.args(["-K", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    #[cfg(windows)]
    {
        // CREATE_NO_WINDOW so zero terminal flash ever appears
        cmd.creation_flags(0x0800_0000);
    }

    let spawn_res = cmd.spawn();
    let mut child = match spawn_res {
        Ok(c) => c,
        Err(e) => {
            if let Some(p) = &temp_body_path {
                let _ = std::fs::remove_file(p);
            }
            return Err(format!("Failed to start curl: {e}"));
        }
    };

    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(cfg.as_bytes());
    }

    let output = child.wait_with_output();
    if let Some(p) = &temp_body_path {
        let _ = std::fs::remove_file(p);
    }

    let output = output.map_err(|e| format!("curl execution failed: {e}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let marker = "\n__KALA_HTTP_STATUS__";
    if let Some(idx) = stdout.rfind(marker) {
        let body_text = stdout[..idx].to_string();
        let code_str = stdout[idx + marker.len()..].trim();
        let status = code_str.parse::<u16>().unwrap_or(0);
        if status == 0 {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            return Err(if stderr.is_empty() {
                "Failed to fetch (network/TLS error)".into()
            } else {
                stderr
            });
        }
        return Ok(HttpResponse {
            status,
            body: body_text,
        });
    }

    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    Err(if stderr.is_empty() {
        "Failed to fetch".into()
    } else {
        stderr
    })
}
