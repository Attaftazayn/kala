use serde::Serialize;
use tauri::WebviewWindow;

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BatteryStatus {
    pub available: bool,
    pub percent: u8,
    pub charging: bool,
    pub ac_connected: bool,
    pub battery_saver: bool,
    pub time_remaining_sec: Option<u32>,
}

#[cfg(windows)]
pub fn read_battery() -> BatteryStatus {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

    let mut status = SYSTEM_POWER_STATUS::default();
    if unsafe { GetSystemPowerStatus(&mut status) }.is_err() {
        return BatteryStatus::default();
    }

    let no_battery = (status.BatteryFlag & 128) != 0 || status.BatteryLifePercent == 255;
    let ac_connected = status.ACLineStatus == 1;
    let charging = (status.BatteryFlag & 8) != 0 || (ac_connected && !no_battery && status.BatteryLifePercent < 100);
    let battery_saver = status.SystemStatusFlag == 1;
    let time_remaining_sec = if status.BatteryLifeTime != u32::MAX && status.BatteryLifeTime > 0 {
        Some(status.BatteryLifeTime)
    } else {
        None
    };

    BatteryStatus {
        available: !no_battery,
        percent: if no_battery { 100 } else { status.BatteryLifePercent.min(100) },
        charging,
        ac_connected,
        battery_saver,
        time_remaining_sec,
    }
}

#[cfg(not(windows))]
pub fn read_battery() -> BatteryStatus {
    BatteryStatus::default()
}

/// Sample median RGB of 3 empty taskbar edge pixels directly below the work area
/// so Kala's bottom-attached notch matches Windows 11/10 taskbar color seamlessly.
#[cfg(windows)]
pub fn sample_taskbar_color(window: &WebviewWindow) -> Option<String> {
    use windows::Win32::Graphics::Gdi::{GetDC, GetPixel, ReleaseDC};

    let monitor = window.current_monitor().ok().flatten().or_else(|| window.primary_monitor().ok().flatten())?;
    let mon_pos = monitor.position();
    let mon_size = monitor.size();
    let area = monitor.work_area();

    let mon_bottom = mon_pos.y + mon_size.height as i32;
    let work_bottom = area.position.y + area.size.height as i32;

    // Only sample when a taskbar occupies space below work_area
    if mon_bottom - work_bottom < 8 {
        return None;
    }

    let sample_y = work_bottom + ((mon_bottom - work_bottom) / 2).min(10).max(3);
    let xs = [
        area.position.x + 28,
        area.position.x + 120,
        (area.position.x + area.size.width as i32 - 380).max(area.position.x + 200),
    ];

    let mut rs = Vec::with_capacity(3);
    let mut gs = Vec::with_capacity(3);
    let mut bs = Vec::with_capacity(3);

    unsafe {
        let hdc = GetDC(None);
        if hdc.is_invalid() {
            return None;
        }
        for x in xs {
            let color = GetPixel(hdc, x, sample_y).0;
            // CLR_INVALID == 0xFFFF_FFFF
            if color != u32::MAX {
                rs.push((color & 0xff) as u8);
                gs.push(((color >> 8) & 0xff) as u8);
                bs.push(((color >> 16) & 0xff) as u8);
            }
        }
        let _ = ReleaseDC(None, hdc);
    }

    if rs.is_empty() {
        return None;
    }
    rs.sort_unstable();
    gs.sort_unstable();
    bs.sort_unstable();
    let mid = rs.len() / 2;
    Some(format!("#{:02x}{:02x}{:02x}", rs[mid], gs[mid], bs[mid]))
}

#[cfg(not(windows))]
pub fn sample_taskbar_color(_window: &WebviewWindow) -> Option<String> {
    None
}
