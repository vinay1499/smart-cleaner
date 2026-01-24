use std::{
    fs,
    path::Path,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use crate::models::FileEntry;

pub struct ScanFilters {
    pub older_than_days: Option<u64>,
    pub include_hidden: bool,
    pub min_size_mb: Option<u64>,
}

pub fn scan_folder(folder: &Path, filters: &ScanFilters) -> Vec<FileEntry> {
    let mut entries = Vec::new();
    scan_dir(folder, filters, &mut entries);
    entries
}

fn scan_dir(dir: &Path, filters: &ScanFilters, entries: &mut Vec<FileEntry>) {
    let Ok(read_dir) = fs::read_dir(dir) else {
        return;
    };

    for entry in read_dir.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let Ok(metadata) = entry.metadata() else {
            continue;
        };
        let is_hidden = is_hidden_path(&path, &name, &metadata);
        if !filters.include_hidden && is_hidden {
            continue;
        }

        let is_dir = metadata.is_dir();
        let permissions = permissions_string(&metadata);
        if is_dir {
            let size_bytes = directory_size(&path, filters);
            if size_bytes == 0 {
                continue;
            }
            if let Some(min_size_mb) = filters.min_size_mb {
                let min_bytes = min_size_mb.saturating_mul(1024 * 1024);
                if size_bytes < min_bytes {
                    continue;
                }
            }
            let modified_epoch_ms = metadata
                .modified()
                .ok()
                .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
                .map(|duration| duration.as_millis() as i64)
                .unwrap_or(0);
            if let Some(older_than_days) = filters.older_than_days {
                let cutoff = SystemTime::now()
                    .checked_sub(Duration::from_secs(older_than_days * 24 * 60 * 60));
                let is_older = match cutoff {
                    Some(cutoff) => metadata.modified().map(|m| m < cutoff).unwrap_or(false),
                    None => false,
                };
                if !is_older {
                    continue;
                }
            }
            entries.push(FileEntry {
                name,
                path: path.to_string_lossy().to_string(),
                size_bytes,
                modified_epoch_ms,
                is_hidden,
                is_dir: true,
                permissions,
            });
            continue;
        }

        if !metadata.is_file() {
            continue;
        }

        let size_bytes = metadata.len();
        if let Some(min_size_mb) = filters.min_size_mb {
            let min_bytes = min_size_mb.saturating_mul(1024 * 1024);
            if size_bytes < min_bytes {
                continue;
            }
        }

        let modified_time = metadata.modified().ok();
        if let Some(older_than_days) = filters.older_than_days {
            let cutoff = SystemTime::now()
                .checked_sub(Duration::from_secs(older_than_days * 24 * 60 * 60));
            let is_older = match (cutoff, modified_time) {
                (Some(cutoff), Some(modified)) => modified < cutoff,
                _ => false,
            };
            if !is_older {
                continue;
            }
        }

        let modified_epoch_ms = modified_time
            .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
            .map(|duration| duration.as_millis() as i64)
            .unwrap_or(0);

        entries.push(FileEntry {
            name,
            path: path.to_string_lossy().to_string(),
            size_bytes,
            modified_epoch_ms,
            is_hidden,
            is_dir: false,
            permissions,
        });
    }
}

fn directory_size(dir: &Path, filters: &ScanFilters) -> u64 {
    let Ok(read_dir) = fs::read_dir(dir) else {
        return 0;
    };
    let mut total = 0u64;
    for entry in read_dir.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let Ok(metadata) = entry.metadata() else {
            continue;
        };
        let is_hidden = is_hidden_path(&path, &name, &metadata);
        if !filters.include_hidden && is_hidden {
            continue;
        }
        if metadata.is_dir() {
            total = total.saturating_add(directory_size(&path, filters));
        } else if metadata.is_file() {
            total = total.saturating_add(metadata.len());
        }
    }
    total
}

fn is_hidden_path(path: &Path, name: &str, metadata: &fs::Metadata) -> bool {
    if name.starts_with('.') {
        return true;
    }
    if is_hidden_metadata(metadata) {
        return true;
    }
    path.components()
        .filter_map(|component| component.as_os_str().to_str())
        .any(|component| component.starts_with('.'))
}

#[cfg(unix)]
fn permissions_string(metadata: &fs::Metadata) -> String {
    use std::os::unix::fs::PermissionsExt;
    let mode = metadata.permissions().mode();
    let flags = [
        (0o400, 'r'),
        (0o200, 'w'),
        (0o100, 'x'),
        (0o040, 'r'),
        (0o020, 'w'),
        (0o010, 'x'),
        (0o004, 'r'),
        (0o002, 'w'),
        (0o001, 'x'),
    ];
    flags
        .iter()
        .map(|(bit, ch)| if mode & bit != 0 { *ch } else { '-' })
        .collect()
}

#[cfg(not(unix))]
fn permissions_string(_metadata: &fs::Metadata) -> String {
    "---".to_string()
}

#[cfg(target_os = "macos")]
fn is_hidden_metadata(metadata: &fs::Metadata) -> bool {
    use std::os::macos::fs::MetadataExt;
    (metadata.st_flags() & libc::UF_HIDDEN) != 0
}

#[cfg(not(target_os = "macos"))]
fn is_hidden_metadata(_metadata: &fs::Metadata) -> bool {
    false
}
