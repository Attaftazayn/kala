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
fn is_whatsapp_session(app_id: &str, title: &str, artist: &str, album: &str) -> bool {
    app_id.contains("whatsapp")
        || app_id.contains("5319275a")
        || title.contains("whatsapp")
        || artist.contains("whatsapp")
        || album.contains("whatsapp")
}

#[cfg(windows)]
fn is_music_player(app_id: &str) -> bool {
    const MUSIC_APPS: &[&str] = &[
        "spotify",
        "applemusic",
        "apple.music",
        "itunes",
        "tidal",
        "deezer",
        "foobar",
        "aimp",
        "musicbee",
        "winamp",
        "vlc",
        "potplayer",
        "wmplayer",
        "youtubemusic",
        "ytmusic",
        "soundcloud",
        "zunemusic",
        "mediaplayer",
        "dopamine",
        "qobuz",
    ];
    MUSIC_APPS.iter().any(|k| app_id.contains(k))
}

#[cfg(windows)]
fn is_chat_app(app_id: &str, title: &str) -> bool {
    const CHAT_APPS: &[&str] = &["telegram", "discord", "slack", "teams", "signal", "messenger"];
    CHAT_APPS.iter().any(|k| app_id.contains(k) || title.contains(k))
}

#[cfg(windows)]
struct SessionSnapshot {
    session: windows::Media::Control::GlobalSystemMediaTransportControlsSession,
    title: String,
    artist: String,
    album: String,
    is_playing: bool,
    position_sec: f64,
    duration_sec: f64,
    props: windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
}

#[cfg(windows)]
fn read_timeline(
    session: &windows::Media::Control::GlobalSystemMediaTransportControlsSession,
    is_playing: bool,
) -> (f64, f64) {
    session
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
        .unwrap_or((0.0, 0.0))
}

/// Inspect all active SMTC sessions and pick the real music/media player.
/// Prevents browser tabs like WhatsApp Web (notification pings / voice notes / open tab)
/// from hijacking Spotify or other dedicated media players.
#[cfg(windows)]
fn select_best_session(
    mgr: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager,
) -> Option<SessionSnapshot> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status;

    let current_app = mgr
        .GetCurrentSession()
        .ok()
        .and_then(|s| s.SourceAppUserModelId().ok())
        .map(|h| h.to_string().to_lowercase());

    let mut sessions = Vec::new();
    if let Ok(list) = mgr.GetSessions() {
        let len = list.Size().unwrap_or(0);
        for i in 0..len {
            if let Ok(s) = list.GetAt(i) {
                sessions.push(s);
            }
        }
    }
    if sessions.is_empty() {
        if let Ok(cur) = mgr.GetCurrentSession() {
            sessions.push(cur);
        }
    }

    let mut best: Option<(i32, SessionSnapshot)> = None;

    for session in sessions {
        let Ok(props) = session.TryGetMediaPropertiesAsync().and_then(|op| op.get()) else {
            continue;
        };
        let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
        if title.trim().is_empty() {
            continue;
        }
        let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
        let album = props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();
        let app_id = session
            .SourceAppUserModelId()
            .map(|h| h.to_string().to_lowercase())
            .unwrap_or_default();

        let is_playing = session
            .GetPlaybackInfo()
            .and_then(|info| info.PlaybackStatus())
            .map(|s| s == Status::Playing)
            .unwrap_or(false);

        let (position_sec, duration_sec) = read_timeline(&session, is_playing);
        let title_lc = title.trim().to_lowercase();
        let artist_lc = artist.trim().to_lowercase();
        let album_lc = album.trim().to_lowercase();
        let is_wa = is_whatsapp_session(&app_id, &title_lc, &artist_lc, &album_lc);
        let short_clip = duration_sec > 0.0 && duration_sec < 12.0;

        // Completely ignore idle/notification WhatsApp entries so they never replace Spotify
        if is_wa && (!is_playing || short_clip || title_lc == "whatsapp" || title_lc == "whatsapp web") {
            continue;
        }

        let mut score: i32 = 0;
        if is_playing {
            score += 100;
        }
        if is_music_player(&app_id) {
            score += 40;
        }
        if is_wa {
            score -= 60;
        } else if is_chat_app(&app_id, &title_lc) {
            score -= 25;
        }
        if short_clip {
            score -= 30;
        }
        if !artist.trim().is_empty() {
            score += 8;
        }
        if !album.trim().is_empty() {
            score += 4;
        }
        if current_app.as_deref() == Some(app_id.as_str()) && !is_wa {
            score += 10;
        }

        let snap = SessionSnapshot {
            session,
            title,
            artist,
            album,
            is_playing,
            position_sec,
            duration_sec,
            props,
        };
        if best.as_ref().map(|(s, _)| score > *s).unwrap_or(true) {
            best = Some((score, snap));
        }
    }

    best.map(|(_, snap)| snap)
}

#[cfg(windows)]
pub fn read_now_playing() -> SmtcNowPlaying {
    use base64::Engine;
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as Manager;
    use windows::Storage::Streams::DataReader;

    let Ok(mgr) = Manager::RequestAsync().and_then(|op| op.get()) else {
        return SmtcNowPlaying::default();
    };
    let Some(best) = select_best_session(&mgr) else {
        return SmtcNowPlaying::default();
    };

    let cover_data_url = best.props.Thumbnail().ok().and_then(|thumb_ref| {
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
        available: !best.title.is_empty(),
        title: best.title,
        artist: best.artist,
        album: best.album,
        is_playing: best.is_playing,
        position_sec: best.position_sec,
        duration_sec: best.duration_sec,
        cover_data_url,
    }
}

#[cfg(windows)]
pub fn send_control(action: &str, seek_sec: Option<f64>) -> bool {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager as Manager;

    let Ok(mgr) = Manager::RequestAsync().and_then(|op| op.get()) else {
        return false;
    };
    let Some(best) = select_best_session(&mgr) else {
        return false;
    };
    let session = best.session;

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
