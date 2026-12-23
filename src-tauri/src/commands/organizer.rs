//! Sortie organizer commands: load videos, load/save swipe config, sort and restore clips.

use std::fs::{self, File};
use std::io;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

use crate::types::{OrganizerConfig, SwipeAction, VideoClip};

const VIDEO_EXTENSIONS: &[&str] = &["mp4", "mov"];
const ORGANIZER_CONFIG_FILENAME: &str = "organizer_config.json";
/// Subfolder that "Delete" moves clips into. Nothing is erased from disk.
const TRASH_DIR_NAME: &str = "_Trash";

/// Path prefixes we must not allow for user-selected source directories.
#[cfg(unix)]
const BLOCKED_PATH_PREFIXES: &[&str] = &["/usr", "/etc", "/bin", "/sbin", "/lib", "/System"];
#[cfg(windows)]
const BLOCKED_PATH_PREFIXES: &[&str] = &[
    "C:\\Windows",
    "C:\\Program Files",
    "C:\\Program Files (x86)",
];

fn is_blocked_directory(path: &Path) -> bool {
    // Path::starts_with compares whole components, so "/library" is not caught by "/lib".
    BLOCKED_PATH_PREFIXES
        .iter()
        .any(|prefix| path.starts_with(prefix))
}

fn get_organizer_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data directory: {e}"))?;
    std::fs::create_dir_all(&app_data_dir)
        .map_err(|e| format!("Failed to create app data directory: {e}"))?;
    Ok(app_data_dir.join(ORGANIZER_CONFIG_FILENAME))
}

fn has_video_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| {
            let ext_lower = e.to_lowercase();
            VIDEO_EXTENSIONS.contains(&ext_lower.as_str())
        })
        .unwrap_or(false)
}

/// Hidden files, including the "._name.mov" companions macOS writes to camera cards.
fn is_hidden(path: &Path) -> bool {
    path.file_name()
        .is_some_and(|name| name.to_string_lossy().starts_with('.'))
}

/// Load video files (mp4, mov) from a directory. Path must not be a system directory.
#[tauri::command]
#[specta::specta]
pub async fn load_videos(path: String) -> Result<Vec<VideoClip>, String> {
    let path_buf = PathBuf::from(&path);
    if !path_buf.is_dir() {
        return Err("Path is not a directory".to_string());
    }
    if is_blocked_directory(&path_buf) {
        return Err("Access to system directories is not allowed".to_string());
    }

    let mut clips = Vec::new();
    let entries =
        std::fs::read_dir(&path_buf).map_err(|e| format!("Failed to read directory: {e}"))?;

    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read entry: {e}"))?;
        let p = entry.path();
        if is_hidden(&p) || !p.is_file() || !has_video_extension(&p) {
            continue;
        }
        let size = std::fs::metadata(&p).map(|m| m.len() as f64).unwrap_or(0.0);
        let filename = p
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();
        let format = p
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_lowercase();
        let path_str = p.to_string_lossy().into_owned();
        clips.push(VideoClip {
            id: path_str.clone(),
            path: path_str,
            filename,
            size,
            duration_secs: 0.0,
            format,
        });
    }

    clips.sort_by(|a, b| a.filename.cmp(&b.filename));
    log::info!("Loaded {} video clips from {}", clips.len(), path);
    Ok(clips)
}

/// Load organizer config from app data. Returns defaults if file does not exist.
#[tauri::command]
#[specta::specta]
pub async fn load_organizer_config(app: AppHandle) -> Result<OrganizerConfig, String> {
    let config_path = get_organizer_config_path(&app)?;
    if !config_path.exists() {
        log::info!("Organizer config not found, using defaults");
        return Ok(OrganizerConfig::default());
    }
    let contents = std::fs::read_to_string(&config_path).map_err(|e| {
        log::error!("Failed to read organizer config: {e}");
        format!("Failed to read config: {e}")
    })?;
    let config: OrganizerConfig = serde_json::from_str(&contents).map_err(|e| {
        log::error!("Failed to parse organizer config: {e}");
        format!("Failed to parse config: {e}")
    })?;
    log::info!("Loaded organizer config");
    Ok(config)
}

/// Save organizer config to app data. Uses atomic write (temp + rename).
#[tauri::command]
#[specta::specta]
pub async fn save_organizer_config(app: AppHandle, config: OrganizerConfig) -> Result<(), String> {
    let config_path = get_organizer_config_path(&app)?;
    let json_content = serde_json::to_string_pretty(&config).map_err(|e| {
        log::error!("Failed to serialize organizer config: {e}");
        format!("Failed to serialize config: {e}")
    })?;
    let temp_path = config_path.with_extension("tmp");
    std::fs::write(&temp_path, json_content).map_err(|e| {
        log::error!("Failed to write organizer config: {e}");
        format!("Failed to write config: {e}")
    })?;
    if let Err(e) = std::fs::rename(&temp_path, &config_path) {
        log::error!("Failed to finalize organizer config: {e}");
        let _ = std::fs::remove_file(&temp_path);
        return Err(format!("Failed to save config: {e}"));
    }
    log::info!("Saved organizer config to {:?}", config_path);
    Ok(())
}

/// True when a rename failed only because source and target are on different drives.
fn is_cross_device(error: &io::Error) -> bool {
    #[cfg(windows)]
    const NOT_SAME_DEVICE: i32 = 17;
    #[cfg(not(windows))]
    const NOT_SAME_DEVICE: i32 = 18;
    error.raw_os_error() == Some(NOT_SAME_DEVICE)
}

/// Copy a file to another drive, keeping its modified date, and flush it to disk.
fn copy_flushed(source: &Path, target: &Path) -> io::Result<()> {
    let mut reader = File::open(source)?;
    let metadata = reader.metadata()?;
    let mut writer = File::create(target)?;
    let written = io::copy(&mut reader, &mut writer)?;
    if written != metadata.len() {
        return Err(io::Error::other("copy is incomplete"));
    }
    if let Ok(modified) = metadata.modified() {
        writer.set_modified(modified)?;
    }
    writer.sync_all()
}

/// Move by copying. The original is removed only after the copy is complete.
fn copy_then_remove(source: &Path, target: &Path) -> io::Result<()> {
    let name = target.file_name().unwrap_or_default().to_string_lossy();
    let partial = target.with_file_name(format!(".{name}.sortie-part"));

    if let Err(e) = copy_flushed(source, &partial).and_then(|()| fs::rename(&partial, target)) {
        let _ = fs::remove_file(&partial);
        return Err(e);
    }
    if let Err(e) = fs::remove_file(source) {
        // The original is still in place, so drop the copy instead of leaving two.
        let _ = fs::remove_file(target);
        return Err(e);
    }
    Ok(())
}

/// Move a file, including between drives.
fn move_file(source: &Path, target: &Path) -> io::Result<()> {
    match fs::rename(source, target) {
        Err(e) if is_cross_device(&e) => copy_then_remove(source, target),
        result => result,
    }
}

/// First free path for `file_name` in `dir`: "clip.mov", "clip (2).mov", "clip (3).mov"...
/// Cameras restart their numbering, so two cards often hold clips with the same name.
fn free_path(dir: &Path, file_name: &Path) -> PathBuf {
    let direct = dir.join(file_name);
    if !direct.exists() {
        return direct;
    }
    let stem = file_name.file_stem().unwrap_or_default().to_string_lossy();
    let extension = file_name
        .extension()
        .map(|e| format!(".{}", e.to_string_lossy()))
        .unwrap_or_default();
    let mut number = 2;
    loop {
        let candidate = dir.join(format!("{stem} ({number}){extension}"));
        if !candidate.exists() {
            return candidate;
        }
        number += 1;
    }
}

/// Apply a swipe action to a file and return its new path.
fn sort_file(source: &Path, action: &SwipeAction) -> Result<PathBuf, String> {
    if !source.exists() {
        return Err("Source file not found".to_string());
    }
    let parent_dir = source
        .parent()
        .ok_or_else(|| "Cannot determine parent directory".to_string())?;
    let file_name = source
        .file_name()
        .ok_or_else(|| "Invalid filename".to_string())?;

    let target_dir = match action {
        SwipeAction::Skip => return Ok(source.to_path_buf()),
        SwipeAction::Delete => parent_dir.join(TRASH_DIR_NAME),
        SwipeAction::Move { target } => {
            let target = target.trim();
            if target.is_empty() {
                return Err("No folder is set for this direction".to_string());
            }
            // Joining an absolute path replaces the parent directory.
            parent_dir.join(target)
        }
    };

    fs::create_dir_all(&target_dir)
        .map_err(|e| format!("Failed to create target directory: {e}"))?;

    if let (Ok(from), Ok(to)) = (parent_dir.canonicalize(), target_dir.canonicalize()) {
        if from == to {
            return Err("The clip is already in that folder".to_string());
        }
    }

    let target_path = free_path(&target_dir, Path::new(file_name));
    move_file(source, &target_path).map_err(|e| format!("Failed to move file: {e}"))?;

    log::info!("Moved {} to {}", source.display(), target_path.display());
    Ok(target_path)
}

/// Move a sorted file back to where it came from.
fn restore_file(current: &Path, original: &Path) -> Result<(), String> {
    // A skipped clip never left its folder.
    if current == original {
        return Ok(());
    }
    if !current.exists() {
        return Err(format!(
            "File not found at current path: {}",
            current.display()
        ));
    }
    if original.exists() {
        return Err(format!(
            "File already exists at original path: {}",
            original.display()
        ));
    }
    if let Some(parent) = original.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to recreate original directory: {e}"))?;
    }
    move_file(current, original).map_err(|e| format!("Failed to move file back: {e}"))?;

    log::info!("Restored {} to {}", current.display(), original.display());
    Ok(())
}

/// Process a clip based on swipe action: move to a folder, move to trash, or skip.
/// Returns the new absolute path of the file.
#[tauri::command]
#[specta::specta]
pub async fn process_clip(clip: VideoClip, action: SwipeAction) -> Result<String, String> {
    // Moving to another drive copies the file, which can take minutes.
    tauri::async_runtime::spawn_blocking(move || sort_file(Path::new(&clip.path), &action))
        .await
        .map_err(|e| format!("Failed to move file: {e}"))?
        .map(|path| path.to_string_lossy().into_owned())
}

/// Undo the last action: move file back to original location.
#[tauri::command]
#[specta::specta]
pub async fn undo_action(current_path: String, original_path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        restore_file(Path::new(&current_path), Path::new(&original_path))
    })
    .await
    .map_err(|e| format!("Failed to move file back: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};

    static NEXT_ID: AtomicU32 = AtomicU32::new(0);

    /// Temporary folder that is removed when the test ends.
    struct TestDir(PathBuf);

    impl TestDir {
        fn new() -> Self {
            let id = NEXT_ID.fetch_add(1, Ordering::Relaxed);
            let dir = std::env::temp_dir().join(format!("sortie-{}-{id}", std::process::id()));
            fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }

        fn file(&self, name: &str, contents: &str) -> PathBuf {
            let path = self.0.join(name);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(&path, contents).unwrap();
            path
        }
    }

    impl Drop for TestDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn move_to(target: &str) -> SwipeAction {
        SwipeAction::Move {
            target: target.to_string(),
        }
    }

    #[test]
    fn moves_into_a_subfolder_and_back() {
        let dir = TestDir::new();
        let clip = dir.file("a.mov", "a");

        let sorted = sort_file(&clip, &move_to("A-Roll")).unwrap();
        assert_eq!(sorted, dir.0.join("A-Roll").join("a.mov"));
        assert!(!clip.exists());

        restore_file(&sorted, &clip).unwrap();
        assert_eq!(fs::read_to_string(&clip).unwrap(), "a");
        assert!(!sorted.exists());
    }

    #[test]
    fn moves_to_an_absolute_folder() {
        let dir = TestDir::new();
        let clip = dir.file("card/a.mov", "a");
        let target = dir.0.join("project");

        let sorted = sort_file(&clip, &move_to(&target.to_string_lossy())).unwrap();
        assert_eq!(sorted, target.join("a.mov"));
    }

    #[test]
    fn delete_keeps_the_file_in_the_trash_folder() {
        let dir = TestDir::new();
        let clip = dir.file("a.mov", "a");
        let sorted = sort_file(&clip, &SwipeAction::Delete).unwrap();
        assert_eq!(sorted, dir.0.join("_Trash").join("a.mov"));
        assert!(sorted.exists());
    }

    #[test]
    fn skip_can_be_undone() {
        let dir = TestDir::new();
        let clip = dir.file("a.mov", "a");
        let sorted = sort_file(&clip, &SwipeAction::Skip).unwrap();
        assert_eq!(sorted, clip);
        restore_file(&sorted, &clip).unwrap();
        assert!(clip.exists());
    }

    #[test]
    fn never_overwrites_a_clip_with_the_same_name() {
        let dir = TestDir::new();
        let taken = dir.file("A-Roll/a.mov", "first");
        dir.file("A-Roll/a (2).mov", "second");
        let clip = dir.file("a.mov", "third");

        let sorted = sort_file(&clip, &move_to("A-Roll")).unwrap();
        assert_eq!(sorted, dir.0.join("A-Roll").join("a (3).mov"));
        assert_eq!(fs::read_to_string(taken).unwrap(), "first");
    }

    #[test]
    fn rejects_an_empty_or_identical_folder() {
        let dir = TestDir::new();
        let clip = dir.file("a.mov", "a");
        assert!(sort_file(&clip, &move_to("  ")).is_err());
        assert!(sort_file(&clip, &move_to(".")).is_err());
        assert!(clip.exists());
    }

    #[test]
    fn restore_does_not_overwrite_the_original_path() {
        let dir = TestDir::new();
        let original = dir.file("a.mov", "newer");
        let current = dir.file("A-Roll/a.mov", "sorted");
        assert!(restore_file(&current, &original).is_err());
        assert_eq!(fs::read_to_string(original).unwrap(), "newer");
        assert!(current.exists());
    }

    #[test]
    fn copy_then_remove_keeps_contents_and_date() {
        let dir = TestDir::new();
        let source = dir.file("a.mov", "footage");
        let target = dir.0.join("b.mov");
        let modified = fs::metadata(&source).unwrap().modified().unwrap();

        copy_then_remove(&source, &target).unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "footage");
        assert_eq!(fs::metadata(&target).unwrap().modified().unwrap(), modified);
        assert!(!source.exists());
        assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 1);
    }

    #[test]
    fn ignores_hidden_companion_files() {
        assert!(is_hidden(Path::new("/card/._A001.mov")));
        assert!(!is_hidden(Path::new("/card/A001.mov")));
    }

    #[cfg(unix)]
    #[test]
    fn blocks_system_folders_but_not_similar_names() {
        assert!(is_blocked_directory(Path::new("/lib/modules")));
        assert!(!is_blocked_directory(Path::new("/library/footage")));
    }
}
