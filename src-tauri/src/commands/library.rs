//! What the vision model saw in each clip, kept between sessions.

use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

use crate::types::ClipRecord;

const LIBRARY_FILENAME: &str = "clip_library.json";
/// Newest records kept. About 1.5 KB each on disk.
const MAX_RECORDS: usize = 2000;

fn library_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data directory: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data directory: {e}"))?;
    Ok(dir.join(LIBRARY_FILENAME))
}

fn read_library(path: &Path) -> Result<Vec<ClipRecord>, String> {
    if !path.exists() {
        return Ok(Vec::new());
    }
    let contents =
        fs::read_to_string(path).map_err(|e| format!("Failed to read clip library: {e}"))?;
    serde_json::from_str(&contents).map_err(|e| format!("Failed to parse clip library: {e}"))
}

/// Write through a temporary file, so an interrupted save leaves the old library.
fn write_library(path: &Path, mut records: Vec<ClipRecord>) -> Result<(), String> {
    let excess = records.len().saturating_sub(MAX_RECORDS);
    records.drain(..excess);
    let json = serde_json::to_string(&records)
        .map_err(|e| format!("Failed to serialize clip library: {e}"))?;
    let temp_path = path.with_extension("tmp");
    fs::write(&temp_path, json).map_err(|e| format!("Failed to write clip library: {e}"))?;
    fs::rename(&temp_path, path).map_err(|e| {
        let _ = fs::remove_file(&temp_path);
        format!("Failed to save clip library: {e}")
    })
}

/// Load every saved clip record, oldest first.
#[tauri::command]
#[specta::specta]
pub async fn load_clip_library(app: AppHandle) -> Result<Vec<ClipRecord>, String> {
    read_library(&library_path(&app)?).inspect_err(|e| log::error!("{e}"))
}

/// Replace the saved clip records. Only the newest are kept.
#[tauri::command]
#[specta::specta]
pub async fn save_clip_library(app: AppHandle, records: Vec<ClipRecord>) -> Result<(), String> {
    write_library(&library_path(&app)?, records).inspect_err(|e| log::error!("{e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(key: &str) -> ClipRecord {
        ClipRecord {
            key: key.to_string(),
            model: "eye".to_string(),
            tags: Vec::new(),
            flaws: Vec::new(),
            quality: 0.5,
            embedding: "AAE=".to_string(),
            destination: Some("Move:A-Roll".to_string()),
        }
    }

    #[test]
    fn library_round_trips_and_keeps_the_newest() {
        let path = std::env::temp_dir().join(format!("sortie-library-{}.json", std::process::id()));
        let _ = fs::remove_file(&path);
        assert!(read_library(&path).unwrap().is_empty());

        let records = (0..MAX_RECORDS + 3)
            .map(|n| record(&n.to_string()))
            .collect();
        write_library(&path, records).unwrap();

        let saved = read_library(&path).unwrap();
        assert_eq!(saved.len(), MAX_RECORDS);
        assert_eq!(saved[0].key, "3");
        assert_eq!(saved[0].destination.as_deref(), Some("Move:A-Roll"));
        fs::remove_file(&path).unwrap();
    }

    #[test]
    fn damaged_library_is_an_error_not_an_empty_one() {
        let path = std::env::temp_dir().join(format!("sortie-damaged-{}.json", std::process::id()));
        fs::write(&path, "{").unwrap();
        assert!(read_library(&path).is_err());
        fs::remove_file(&path).unwrap();
    }
}
