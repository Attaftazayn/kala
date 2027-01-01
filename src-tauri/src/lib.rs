mod converter;
mod http;
mod ocr;
mod secrets;
mod smtc;
mod system;

use http::HttpResponse;
use smtc::SmtcNowPlaying;
use std::collections::HashMap;
use system::BatteryStatus;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Monitor, PhysicalPosition, PhysicalSize, State, WebviewWindow,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt as AutostartExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[derive(Clone, Copy, Default)]
struct Hitbox {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    interactive: bool,
}

struct OverlayState {
    hitbox: Arc<Mutex<Hitbox>>,
    extra_hitboxes: Arc<Mutex<HashMap<String, Hitbox>>>,
}

/// Apply Windows extended styles so Kala stays hidden from Alt+Tab and
/// optionally avoids stealing focus from active apps until an input/modal opens.
#[cfg(windows)]
fn set_no_activate(window: &WebviewWindow, no_activate: bool) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    };
    if let Ok(raw) = window.hwnd() {
        unsafe {
            let hwnd = HWND(raw.0 as _);
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) | (WS_EX_TOOLWINDOW.0 as isize);
            let next = if no_activate {
                ex | (WS_EX_NOACTIVATE.0 as isize)
            } else {
                ex & !(WS_EX_NOACTIVATE.0 as isize)
            };
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
        }
    }
}

#[cfg(not(windows))]
fn set_no_activate(_window: &WebviewWindow, _no_activate: bool) {}

#[cfg(windows)]
fn start_hitbox_poller(
    window: WebviewWindow,
    hitbox: Arc<Mutex<Hitbox>>,
    extra_hitboxes: Arc<Mutex<HashMap<String, Hitbox>>>,
) {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    std::thread::spawn(move || {
        let mut last_ignore = true;
        loop {
            std::thread::sleep(Duration::from_millis(50));
            let hb = match hitbox.lock() {
                Ok(guard) => *guard,
                Err(_) => continue,
            };
            if hb.interactive {
                if last_ignore {
                    let _ = window.set_ignore_cursor_events(false);
                    last_ignore = false;
                }
                continue;
            }
            let mut pt = POINT::default();
            let got = unsafe { GetCursorPos(&mut pt) }.is_ok();
            if !got {
                continue;
            }
            let inside = if let (Ok(win_pos), Ok(scale)) = (window.inner_position(), window.scale_factor()) {
                let lx = (pt.x - win_pos.x) as f64 / scale;
                let ly = (pt.y - win_pos.y) as f64 / scale;
                let pad = 14.0;
                let in_rect = |r: &Hitbox| {
                    r.w > 0.0
                        && r.h > 0.0
                        && lx >= r.x - pad
                        && lx <= r.x + r.w + pad
                        && ly >= r.y - pad
                        && ly <= r.y + r.h + pad
                };
                let in_main = in_rect(&hb);
                let in_extra = extra_hitboxes
                    .lock()
                    .map(|map| map.values().any(in_rect))
                    .unwrap_or(false);
                in_main || in_extra
            } else {
                false
            };
            let should_ignore = !inside;
            if should_ignore != last_ignore {
                let _ = window.set_ignore_cursor_events(should_ignore);
                last_ignore = should_ignore;
            }
        }
    });
}

#[cfg(not(windows))]
fn start_hitbox_poller(
    _window: WebviewWindow,
    _hitbox: Arc<Mutex<Hitbox>>,
    _extra_hitboxes: Arc<Mutex<HashMap<String, Hitbox>>>,
) {}

fn resolve_monitor(window: &WebviewWindow, monitor_name: Option<&str>) -> Option<Monitor> {
    if let Some(target) = monitor_name {
        if let Ok(list) = window.available_monitors() {
            if let Some(m) = list.into_iter().find(|m| m.name().map(|n| n == target).unwrap_or(false)) {
                return Some(m);
            }
        }
    }
    window.primary_monitor().ok().flatten()
}

fn position_for_edge(window: &WebviewWindow, edge: &str, monitor_name: Option<&str>) {
    if let Some(monitor) = resolve_monitor(window, monitor_name) {
        let area = monitor.work_area();
        let scale = monitor.scale_factor();
        let ax = area.position.x;
        let ay = area.position.y;
        let aw = area.size.width as i32;
        let ah = area.size.height as i32;

        // Clamp window size inside monitor work area so smaller laptops / 125%-150% DPI never clip!
        let max_w = (1020.0 * scale) as i32;
        let max_h = (580.0 * scale) as i32;
        let target_w = max_w.min(aw).max(320) as u32;
        let target_h = max_h.min(ah).max(240) as u32;
        let _ = window.set_size(PhysicalSize::new(target_w, target_h));

        let ww = target_w as i32;
        let wh = target_h as i32;
        let (x, y) = match edge {
            "bottom" => (ax + (aw - ww) / 2, ay + ah - wh),
            "left" => (ax, ay + (ah - wh) / 2),
            "right" => (ax + aw - ww, ay + (ah - wh) / 2),
            _ => (ax + (aw - ww) / 2, monitor.position().y),
        };
        let _ = window.set_position(PhysicalPosition::new(x, y));
    }
}

fn position_top_center(window: &WebviewWindow) {
    position_for_edge(window, "top", None);
}

#[tauri::command]
fn set_ignore_cursor_events(
    state: State<'_, OverlayState>,
    window: WebviewWindow,
    ignore: bool,
) -> Result<(), String> {
    if let Ok(mut hb) = state.hitbox.lock() {
        hb.interactive = !ignore;
    }
    window
        .set_ignore_cursor_events(ignore)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn set_notch_hitbox(
    state: State<'_, OverlayState>,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
) -> Result<(), String> {
    if let Ok(mut hb) = state.hitbox.lock() {
        hb.x = x;
        hb.y = y;
        hb.w = w;
        hb.h = h;
    }
    Ok(())
}

#[tauri::command]
fn set_extra_hitbox(
    state: State<'_, OverlayState>,
    id: String,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
) -> Result<(), String> {
    if let Ok(mut map) = state.extra_hitboxes.lock() {
        map.insert(id, Hitbox { x, y, w, h, interactive: false });
    }
    Ok(())
}

#[tauri::command]
fn clear_extra_hitbox(state: State<'_, OverlayState>, id: String) -> Result<(), String> {
    if let Ok(mut map) = state.extra_hitboxes.lock() {
        map.remove(&id);
    }
    Ok(())
}

#[tauri::command]
fn set_allow_focus(window: WebviewWindow, allow: bool) -> Result<(), String> {
    set_no_activate(&window, !allow);
    if allow {
        let _ = window.set_focus();
    }
    Ok(())
}

#[tauri::command]
fn set_always_on_top(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    window.set_always_on_top(enabled).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_modal_fullscreen(
    window: WebviewWindow,
    open: bool,
    edge: String,
    monitor_name: Option<String>,
) -> Result<(), String> {
    if open {
        if let Some(monitor) = resolve_monitor(&window, monitor_name.as_deref()) {
            let area = monitor.work_area();
            let _ = window.set_size(PhysicalSize::new(area.size.width, area.size.height));
            let _ = window.set_position(PhysicalPosition::new(area.position.x, area.position.y));
        }
    } else {
        position_for_edge(&window, &edge, monitor_name.as_deref());
    }
    Ok(())
}

#[tauri::command]
fn set_notch_position(
    window: WebviewWindow,
    position: String,
    monitor_name: Option<String>,
) -> Result<(), String> {
    position_for_edge(&window, &position, monitor_name.as_deref());
    Ok(())
}

#[tauri::command]
fn list_monitors(window: WebviewWindow) -> Vec<String> {
    window
        .available_monitors()
        .map(|list| {
            list.into_iter()
                .filter_map(|m| m.name().map(|n| n.to_string()))
                .collect()
        })
        .unwrap_or_default()
}

#[tauri::command]
fn dpapi_save_secret(key: String, value: String) -> Result<(), String> {
    secrets::save_secret(&key, &value)
}

#[tauri::command]
fn dpapi_load_secret(key: String) -> Result<Option<String>, String> {
    secrets::load_secret(&key)
}

#[tauri::command]
fn get_autostart_enabled(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
fn toggle_autostart(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let autostart = app.autolaunch();
    if enabled {
        autostart.enable().map_err(|e| e.to_string())?;
    } else {
        autostart.disable().map_err(|e| e.to_string())?;
    }
    autostart.is_enabled().map_err(|e| e.to_string())
}

/// Enable Windows HKCU Run autostart automatically once on first launch (zero Admin required).
/// Respects user choice afterward if disabled via Settings or the tray menu.
fn ensure_default_autostart(app: &AppHandle) {
    let Some(base) = std::env::var_os("APPDATA").map(std::path::PathBuf::from) else {
        return;
    };
    let dir = base.join("Kala");
    let marker = dir.join(".autostart_init");
    if marker.exists() {
        return;
    }
    let _ = std::fs::create_dir_all(&dir);
    let _ = app.autolaunch().enable();
    let _ = std::fs::write(&marker, b"1");
}

#[tauri::command]
async fn smtc_get_now_playing() -> SmtcNowPlaying {
    tauri::async_runtime::spawn_blocking(smtc::read_now_playing)
        .await
        .unwrap_or_default()
}

#[tauri::command]
async fn smtc_control(action: String, seek_sec: Option<f64>) -> bool {
    tauri::async_runtime::spawn_blocking(move || smtc::send_control(&action, seek_sec))
        .await
        .unwrap_or(false)
}

#[tauri::command]
async fn get_battery_status() -> BatteryStatus {
    tauri::async_runtime::spawn_blocking(system::read_battery)
        .await
        .unwrap_or_default()
}

#[tauri::command]
async fn http_request(
    method: String,
    url: String,
    headers: HashMap<String, String>,
    body: Option<String>,
    timeout_sec: Option<u64>,
) -> Result<HttpResponse, String> {
    tauri::async_runtime::spawn_blocking(move || {
        http::request(&method, &url, headers, body, timeout_sec.unwrap_or(25))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn get_taskbar_color(window: WebviewWindow) -> Option<String> {
    system::sample_taskbar_color(&window)
}

#[tauri::command]
async fn ocr_screen_region(x: i32, y: i32, w: i32, h: i32) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || ocr::ocr_screen_region(x, y, w, h))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn ocr_image_base64(data_url: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || ocr::ocr_image_base64(&data_url))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn ffmpeg_status() -> Option<String> {
    tauri::async_runtime::spawn_blocking(converter::find_ffmpeg)
        .await
        .unwrap_or(None)
}

#[tauri::command]
async fn convert_media_path(input_path: String, target_ext: String, out_stem: Option<String>) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        converter::convert_media_path(&input_path, &target_ext, out_stem.as_deref())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn convert_media_base64(
    input_b64: String,
    src_ext: String,
    target_ext: String,
    stem: String,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        converter::convert_media_base64(&input_b64, &src_ext, &target_ext, &stem)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn read_file_base64(path: String) -> Result<converter::ReadFileResult, String> {
    tauri::async_runtime::spawn_blocking(move || converter::read_file_base64(&path))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn save_converted_file(filename: String, base64_data: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || converter::save_converted_file(&filename, &base64_data))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn reveal_file(path: String) -> Result<(), String> {
    converter::reveal_file(&path)
}

#[tauri::command]
fn open_file(path: String) -> Result<(), String> {
    converter::open_file(&path)
}

#[tauri::command]
async fn pdf_page_count(pdf_b64: String) -> Result<u32, String> {
    tauri::async_runtime::spawn_blocking(move || converter::pdf_page_count(&pdf_b64))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn pdf_render_page_png_base64(pdf_b64: String, page_index: u32, max_width: u32) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        converter::pdf_render_page_png_base64(&pdf_b64, page_index, max_width)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn pdf_to_ocr_text(pdf_b64: String, max_pages: u32) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || converter::pdf_to_ocr_text(&pdf_b64, max_pages))
        .await
        .map_err(|e| e.to_string())?
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "toggle", "Show / Hide Notch", true, None::<&str>)?;
    let ask_ai = MenuItem::with_id(app, "ai", "Ask Kala AI (Ctrl+Alt+Space)", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Kala Settings", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let autostart_on = app.autolaunch().is_enabled().unwrap_or(false);
    let autostart_label = if autostart_on {
        "Start with Windows (On)"
    } else {
        "Start with Windows (Off)"
    };
    let autostart = MenuItem::with_id(app, "autostart", autostart_label, true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Kala", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&toggle, &ask_ai, &settings, &sep, &autostart, &sep2, &quit])?;
    let autostart_item = autostart.clone();

    let mut builder = TrayIconBuilder::with_id("kala-tray")
        .menu(&menu)
        .tooltip("Kala — Living Notch")
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "toggle" => {
                if let Some(win) = app.get_webview_window("main") {
                    let visible = win.is_visible().unwrap_or(true);
                    if visible {
                        let _ = win.hide();
                    } else {
                        let _ = win.show();
                        position_top_center(&win);
                    }
                }
            }
            "ai" => {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.show();
                    let _ = win.emit("kala://hotkey", "ai");
                }
            }
            "settings" => {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.show();
                    let _ = win.emit("kala://tray", "settings");
                }
            }
            "autostart" => {
                let mgr = app.autolaunch();
                let next = !mgr.is_enabled().unwrap_or(false);
                if next {
                    let _ = mgr.enable();
                } else {
                    let _ = mgr.disable();
                }
                let actual = mgr.is_enabled().unwrap_or(false);
                let _ = autostart_item.set_text(if actual {
                    "Start with Windows (On)"
                } else {
                    "Start with Windows (Off)"
                });
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.show();
                    let _ = win.emit("kala://tray", "toggle-open");
                }
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    builder.build(app)?;
    Ok(())
}

fn setup_shortcuts(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let bindings = [
        (Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::Space), "ai"),
        (Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyN), "notes"),
        (Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyT), "tools"),
        (Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyM), "media"),
        (Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyS), "selected"),
    ];

    for (sc, action) in bindings {
        let label = action.to_string();
        let _ = app.global_shortcut().on_shortcut(sc, move |handle, _shortcut, ev| {
            if ev.state == ShortcutState::Pressed {
                if let Some(win) = handle.get_webview_window("main") {
                    let _ = win.show();
                    let _ = win.emit("kala://hotkey", label.as_str());
                }
            }
        });
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hitbox = Arc::new(Mutex::new(Hitbox::default()));
    let extra_hitboxes = Arc::new(Mutex::new(HashMap::new()));
    tauri::Builder::default()
        .manage(OverlayState {
            hitbox: Arc::clone(&hitbox),
            extra_hitboxes: Arc::clone(&extra_hitboxes),
        })
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec![])))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            set_ignore_cursor_events,
            set_notch_hitbox,
            set_extra_hitbox,
            clear_extra_hitbox,
            set_allow_focus,
            set_always_on_top,
            set_modal_fullscreen,
            set_notch_position,
            list_monitors,
            dpapi_save_secret,
            dpapi_load_secret,
            get_autostart_enabled,
            toggle_autostart,
            smtc_get_now_playing,
            smtc_control,
            get_battery_status,
            get_taskbar_color,
            http_request,
            ocr_screen_region,
            ocr_image_base64,
            ffmpeg_status,
            convert_media_path,
            convert_media_base64,
            read_file_base64,
            save_converted_file,
            reveal_file,
            open_file,
            pdf_page_count,
            pdf_render_page_png_base64,
            pdf_to_ocr_text,
        ])
        .setup(move |app| {
            let handle = app.handle();
            ensure_default_autostart(handle);
            setup_tray(handle)?;
            let _ = setup_shortcuts(handle);

            if let Some(win) = app.get_webview_window("main") {
                set_no_activate(&win, true);
                position_top_center(&win);
                let _ = win.set_ignore_cursor_events(true);
                start_hitbox_poller(win, Arc::clone(&hitbox), Arc::clone(&extra_hitboxes));
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Kala");
}
