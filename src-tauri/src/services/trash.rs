use std::fs;

#[cfg(unix)]
use std::os::unix::fs::MetadataExt;

pub fn move_to_trash(paths: &[String]) -> Result<usize, String> {
    let mut moved = 0;
    for path in paths {
        // Avoid touching files that would require elevation.
        if !can_modify_path(path)? {
            return Err(format!("Permission denied for {path}"));
        }
        trash::delete(path).map_err(|err| format!("Failed to move to trash: {path} ({err})"))?;
        moved += 1;
    }
    Ok(moved)
}

pub fn delete_permanently(paths: &[String]) -> Result<usize, String> {
    let mut deleted = 0;
    for path in paths {
        if !can_modify_path(path)? {
            return Err(format!("Permission denied for {path}"));
        }
        if fs::remove_file(path).is_ok() || fs::remove_dir_all(path).is_ok() {
            deleted += 1;
        }
    }
    Ok(deleted)
}

fn can_modify_path(path: &str) -> Result<bool, String> {
    let metadata = fs::metadata(path)
        .map_err(|err| format!("Failed to read metadata for {path}: {err}"))?;

    #[cfg(unix)]
    {
        let uid = metadata.uid();
        let mode = metadata.mode();
        let euid = unsafe { libc::geteuid() };
        let owner_write = mode & 0o200 != 0;
        return Ok(uid == euid && owner_write);
    }

    #[cfg(not(unix))]
    {
        let readonly = metadata.permissions().readonly();
        return Ok(!readonly);
    }
}
