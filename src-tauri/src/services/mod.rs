mod scan;
mod trash;

pub use scan::{scan_folder, ScanFilters};
pub use trash::{delete_permanently, move_to_trash};
