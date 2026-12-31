use std::path::PathBuf;

fn secret_path(key: &str) -> Result<PathBuf, String> {
    let safe: String = key
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    if safe.is_empty() {
        return Err("Invalid secret key".into());
    }
    let base = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .ok_or_else(|| "APPDATA unavailable".to_string())?;
    let dir = base.join("Kala").join("secrets");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join(format!("{safe}.dpapi")))
}

#[cfg(windows)]
pub fn save_secret(key: &str, value: &str) -> Result<(), String> {
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    use windows::Win32::Security::Cryptography::{
        CryptProtectData, CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN,
    };

    let path = secret_path(key)?;
    if value.is_empty() {
        let _ = std::fs::remove_file(path);
        return Ok(());
    }
    let mut bytes = value.as_bytes().to_vec();
    let in_blob = CRYPT_INTEGER_BLOB {
        cbData: bytes.len() as u32,
        pbData: bytes.as_mut_ptr(),
    };
    let mut out_blob = CRYPT_INTEGER_BLOB::default();
    unsafe {
        CryptProtectData(
            &in_blob,
            None,
            None,
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut out_blob,
        )
        .map_err(|e| format!("CryptProtectData failed: {e}"))?;
        let encrypted = std::slice::from_raw_parts(out_blob.pbData, out_blob.cbData as usize).to_vec();
        let _ = LocalFree(Some(HLOCAL(out_blob.pbData as _)));
        std::fs::write(path, encrypted).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(windows)]
pub fn load_secret(key: &str) -> Result<Option<String>, String> {
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    use windows::Win32::Security::Cryptography::{
        CryptUnprotectData, CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN,
    };

    let path = secret_path(key)?;
    if !path.exists() {
        return Ok(None);
    }
    let mut encrypted = std::fs::read(path).map_err(|e| e.to_string())?;
    let in_blob = CRYPT_INTEGER_BLOB {
        cbData: encrypted.len() as u32,
        pbData: encrypted.as_mut_ptr(),
    };
    let mut out_blob = CRYPT_INTEGER_BLOB::default();
    unsafe {
        CryptUnprotectData(
            &in_blob,
            None,
            None,
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut out_blob,
        )
        .map_err(|e| format!("CryptUnprotectData failed: {e}"))?;
        let plain = std::slice::from_raw_parts(out_blob.pbData, out_blob.cbData as usize).to_vec();
        let _ = LocalFree(Some(HLOCAL(out_blob.pbData as _)));
        let text = String::from_utf8(plain).map_err(|e| e.to_string())?;
        Ok(Some(text))
    }
}

#[cfg(not(windows))]
pub fn save_secret(_key: &str, _value: &str) -> Result<(), String> {
    Err("DPAPI is only available on Windows".into())
}

#[cfg(not(windows))]
pub fn load_secret(_key: &str) -> Result<Option<String>, String> {
    Ok(None)
}
