use std::path::PathBuf;

use crate::models::FileEntry;
use crate::services::{delete_permanently, move_to_trash, scan_folder, ScanFilters};

#[tauri::command]
pub async fn scan_files(
    folder: String,
    older_than_days: Option<u64>,
    include_hidden: bool,
    min_size_mb: Option<u64>,
) -> Result<Vec<FileEntry>, String> {
    let path = PathBuf::from(&folder);
    if !path.exists() {
        return Err("Folder does not exist".to_string());
    }
    if !path.is_dir() {
        return Err("Provided path is not a folder".to_string());
    }

    let filters = ScanFilters {
        older_than_days,
        include_hidden,
        min_size_mb,
    };

    tauri::async_runtime::spawn_blocking(move || scan_folder(&path, &filters))
        .await
        .map_err(|err| format!("Scan failed: {err}"))
}

#[tauri::command]
pub fn move_files_to_trash(paths: Vec<String>) -> Result<usize, String> {
    move_to_trash(&paths)
}

#[tauri::command]
pub fn delete_files_permanently(paths: Vec<String>) -> Result<usize, String> {
    delete_permanently(&paths)
}
