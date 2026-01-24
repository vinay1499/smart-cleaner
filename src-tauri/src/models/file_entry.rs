use serde::Serialize;

#[derive(Serialize)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub size_bytes: u64,
    pub modified_epoch_ms: i64,
    pub is_hidden: bool,
    pub is_dir: bool,
    pub permissions: String,
}
