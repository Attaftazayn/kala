use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SmtcNowPlaying {
    pub available: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub is_playing: bool,
    pub position_sec: f64,
    pub duration_sec: f64,
    pub cover_data_url: Option<String>,
}

impl Default for SmtcNowPlaying {
    fn default() -> Self {
        Self {
            available: false,
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            is_playing: false,
            position_sec: 0.0,
            duration_sec: 0.0,
            cover_data_url: None,
        }
    }
}

#[cfg(windows)]
pub fn read_now_playing() -> SmtcNowPlaying {
    use base64::Engine;
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager as Manager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
    };
    use windows::Storage::Streams::DataReader;

    let Ok(mgr_op) = Manager::RequestAsync() else {
        return SmtcNowPlaying::default();
    };
    let Ok(mgr) = mgr_op.get() else {
        return SmtcNowPlaying::default();
    };
    let Ok(session) = mgr.GetCurrentSession() else {
        return SmtcNowPlaying::default();
    };

    let props = match session.TryGetMediaPropertiesAsync().and_then(|op| op.get()) {
        Ok(p) => p,
        Err(_) => return SmtcNowPlaying::default(),
    };

    let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
    let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
    let album = props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();

    let is_playing = session
        .GetPlaybackInfo()
        .and_then(|info| info.PlaybackStatus())
        .map(|s| s == Status::Playing)
        .unwrap_or(false);

    let (position_sec, duration_sec) = session
        .GetTimelineProperties()
        .map(|tl| {
            let start = tl.StartTime().map(|d| d.Duration as f64 / 10_000_000.0).unwrap_or(0.0);
            let raw_pos = tl.Position().map(|d| d.Duration as f64 / 10_000_000.0).unwrap_or(0.0);
            let raw_end = tl.EndTime().map(|d| d.Duration as f64 / 10_000_000.0).unwrap_or(0.0);
            let mut pos = (raw_pos - start).max(0.0);
            let dur = (raw_end - start).max(0.0);

            // Extrapolate live position from WinRT LastUpdatedTime while playing, because
            // Chrome/Edge/YouTube/Spotify only update Position on seek/pause/track change!
            if is_playing {
                if let Ok(updated) = tl.LastUpdatedTime() {
                    if let Ok(now_unix) = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH) {
                        const EPOCH_DIFF_TICKS: i64 = 11_644_473_600 * 10_000_000;
                        let now_ticks = (now_unix.as_secs() as i64) * 10_000_000
                            + (now_unix.subsec_nanos() as i64 / 100)
                            + EPOCH_DIFF_TICKS;
                        let elapsed = (now_ticks - updated.UniversalTime) as f64 / 10_000_000.0;
                        if elapsed > 0.0 && elapsed < 3600.0 {
                            pos += elapsed;
                        }
                    }
                }
            }
            if dur > 0.0 {
                pos = pos.min(dur);
            }
            (pos, dur)
        })
        .unwrap_or((0.0, 0.0));

    let cover_data_url = props.Thumbnail().ok().and_then(|thumb_ref| {
        let stream = thumb_ref.OpenReadAsync().ok()?.get().ok()?;
        let size = stream.Size().ok()?;
        if size == 0 || size > 4 * 1024 * 1024 {
            return None;
        }
        let mime = stream
            .ContentType()
            .map(|s| s.to_string())
            .unwrap_or_else(|_| "image/png".to_string());
        let input = stream.GetInputStreamAt(0).ok()?;
        let reader = DataReader::CreateDataReader(&input).ok()?;
        reader.LoadAsync(size as u32).ok()?.get().ok()?;
        let mut bytes = vec![0u8; size as usize];
        reader.ReadBytes(&mut bytes).ok()?;
        let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
        Some(format!("data:{};base64,{}", mime, b64))
    });

    SmtcNowPlaying {
        available: !title.is_empty(),
        title,
        artist,
        album,
        is_playing,
        position_sec,
        duration_sec,
        cover_data_url,
    }
}

#[cfg(windows)]
pub fn send_control(action: &str, seek_sec: Option<f64>) -> bool {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as Manager;

    let Ok(mgr) = Manager::RequestAsync().and_then(|op| op.get()) else {
        return false;
    };
    let Ok(session) = mgr.GetCurrentSession() else {
        return false;
    };

    match action {
        "toggle" => session.TryTogglePlayPauseAsync().and_then(|o| o.get()).unwrap_or(false),
        "next" => session.TrySkipNextAsync().and_then(|o| o.get()).unwrap_or(false),
        "prev" => session.TrySkipPreviousAsync().and_then(|o| o.get()).unwrap_or(false),
        "seek" => {
            if let Some(sec) = seek_sec {
                let ticks = (sec.max(0.0) * 10_000_000.0) as i64;
                session.TryChangePlaybackPositionAsync(ticks).and_then(|o| o.get()).unwrap_or(false)
            } else {
                false
            }
        }
        _ => false,
    }
}

#[cfg(not(windows))]
pub fn read_now_playing() -> SmtcNowPlaying {
    SmtcNowPlaying::default()
}

#[cfg(not(windows))]
pub fn send_control(_action: &str, _seek_sec: Option<f64>) -> bool {
    false
}
