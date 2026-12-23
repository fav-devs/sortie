//! Shared types and validation functions for the Tauri application.

use regex::Regex;
use serde::{Deserialize, Serialize};
use specta::Type;
use std::collections::HashMap;
use std::sync::LazyLock;

/// Default shortcut for the quick pane
pub const DEFAULT_QUICK_PANE_SHORTCUT: &str = "CommandOrControl+Shift+.";

/// Maximum size for recovery data files (10MB)
pub const MAX_RECOVERY_DATA_BYTES: u32 = 10_485_760;

/// Pre-compiled regex pattern for filename validation.
/// Only allows alphanumeric characters, dashes, underscores, and a single extension.
pub static FILENAME_PATTERN: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[a-zA-Z0-9_-]+(\.[a-zA-Z0-9]+)?$")
        .expect("Failed to compile filename regex pattern")
});

// ============================================================================
// Preferences
// ============================================================================

/// Application preferences that persist to disk.
/// Only contains settings that should be saved between sessions.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct AppPreferences {
    pub theme: String,
    /// Global shortcut for quick pane (e.g., "CommandOrControl+Shift+.")
    /// If None, uses the default shortcut
    pub quick_pane_shortcut: Option<String>,
    /// User's preferred language (e.g., "en", "es", "de")
    /// If None, uses system locale detection
    pub language: Option<String>,
}

impl Default for AppPreferences {
    fn default() -> Self {
        Self {
            theme: "system".to_string(),
            quick_pane_shortcut: None, // None means use default
            language: None,            // None means use system locale
        }
    }
}

// ============================================================================
// Recovery Errors
// ============================================================================

/// Error types for recovery operations (typed for frontend matching)
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(tag = "type")]
pub enum RecoveryError {
    /// File does not exist (expected case, not a failure)
    FileNotFound,
    /// Filename validation failed
    ValidationError { message: String },
    /// Data exceeds size limit
    DataTooLarge { max_bytes: u32 },
    /// File system read/write error
    IoError { message: String },
    /// JSON serialization/deserialization error
    ParseError { message: String },
}

impl std::fmt::Display for RecoveryError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            RecoveryError::FileNotFound => write!(f, "File not found"),
            RecoveryError::ValidationError { message } => write!(f, "Validation error: {message}"),
            RecoveryError::DataTooLarge { max_bytes } => {
                write!(f, "Data too large (max {max_bytes} bytes)")
            }
            RecoveryError::IoError { message } => write!(f, "IO error: {message}"),
            RecoveryError::ParseError { message } => write!(f, "Parse error: {message}"),
        }
    }
}

// ============================================================================
// Validation Functions
// ============================================================================

/// Validates a filename for safe file system operations.
/// Only allows alphanumeric characters, dashes, underscores, and a single extension.
pub fn validate_filename(filename: &str) -> Result<(), String> {
    if filename.is_empty() {
        return Err("Filename cannot be empty".to_string());
    }

    if filename.chars().count() > 100 {
        return Err("Filename too long (max 100 characters)".to_string());
    }

    if !FILENAME_PATTERN.is_match(filename) {
        return Err(
            "Invalid filename: only alphanumeric characters, dashes, underscores, and dots allowed"
                .to_string(),
        );
    }

    Ok(())
}

/// Validates string input length (by character count, not bytes).
pub fn validate_string_input(input: &str, max_len: usize, field_name: &str) -> Result<(), String> {
    let char_count = input.chars().count();
    if char_count > max_len {
        return Err(format!("{field_name} too long (max {max_len} characters)"));
    }
    Ok(())
}

/// Validates theme value.
pub fn validate_theme(theme: &str) -> Result<(), String> {
    match theme {
        "light" | "dark" | "system" => Ok(()),
        _ => Err("Invalid theme: must be 'light', 'dark', or 'system'".to_string()),
    }
}

// ============================================================================
// Sortie Organizer
// ============================================================================

/// A video clip discovered in a source directory.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct VideoClip {
    pub id: String,
    pub path: String,
    pub filename: String,
    /// File size in bytes (f64 for TypeScript compatibility; exact well beyond any video file).
    pub size: f64,
    /// Duration in seconds; 0.0 if not probed (MVP).
    pub duration_secs: f64,
    /// Extension / format, e.g. "mp4", "mov".
    pub format: String,
}

/// Action to perform when user swipes in a direction.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(tag = "type")]
pub enum SwipeAction {
    /// Move file to a specific folder (relative or absolute).
    Move { target: String },
    /// Move file to trash/delete.
    Delete,
    /// Skip file (no action).
    Skip,
}

/// Mapping of swipe direction to action.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct SwipeConfig {
    pub up: SwipeAction,
    pub down: SwipeAction,
    pub left: SwipeAction,
    pub right: SwipeAction,
}

impl Default for SwipeConfig {
    fn default() -> Self {
        Self {
            up: SwipeAction::Skip,
            down: SwipeAction::Delete,
            left: SwipeAction::Move {
                target: "B-Roll".to_string(),
            },
            right: SwipeAction::Move {
                target: "A-Roll".to_string(),
            },
        }
    }
}

/// Persistent organizer settings (swipe config + recently opened folders).
#[derive(Debug, Clone, Default, Serialize, Deserialize, Type)]
pub struct OrganizerConfig {
    pub swipe: SwipeConfig,
    /// Source folders opened most recently, newest first.
    #[serde(default)]
    pub recent_folders: Vec<String>,
    #[serde(default)]
    pub ai: AiSettings,
}

/// Where llama-server listens unless told otherwise.
pub const DEFAULT_DECISION_SERVER: &str = "http://127.0.0.1:8080";

/// Clip analysis and suggestions. Off until the user turns it on.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
#[serde(default)]
pub struct AiSettings {
    pub enabled: bool,
    /// Also ask a decision model that the user runs on this computer.
    pub decisions: bool,
    pub server_url: String,
    /// What belongs in each folder, by destination key, e.g. "Move:A-Roll".
    pub descriptions: HashMap<String, String>,
}

impl Default for AiSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            decisions: false,
            server_url: DEFAULT_DECISION_SERVER.to_string(),
            descriptions: HashMap::new(),
        }
    }
}

/// A folder the decision model can choose.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct DecisionOption {
    pub name: String,
    pub description: Option<String>,
}

/// Why the decision model gave no answer (typed for frontend matching).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
#[serde(tag = "type")]
pub enum DecisionError {
    /// Not an http address on this computer. Frames are never sent elsewhere.
    NotLocal,
    /// Nothing is listening at the address.
    Unreachable,
    /// The server runs a model that cannot answer questions about pictures.
    WrongModel,
    /// The server answered with an error or something unexpected.
    Failed { message: String },
}

/// One thing seen in a clip, e.g. "beach", with a confidence from 0 to 1.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct ClipTag {
    pub id: String,
    pub confidence: f64,
}

/// What the vision model saw in a clip, and where the user sent it.
/// Records with a destination are the examples that suggestions learn from.
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct ClipRecord {
    /// File name and size, so a clip is recognised after it has moved.
    pub key: String,
    /// Model version. Records from another version are analysed again.
    pub model: String,
    pub tags: Vec<ClipTag>,
    /// Problems present in every sampled frame, e.g. "blurry".
    pub flaws: Vec<ClipTag>,
    /// How good a take it is compared with others, 0 to 1.
    pub quality: f64,
    /// Base64 of one signed byte per dimension.
    pub embedding: String,
    /// Destination key, e.g. "Move:A-Roll". None until the clip is sorted.
    pub destination: Option<String>,
}

/// Session snapshot for resume (optional; used in future save_session/load_session).
#[allow(dead_code)]
#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct OrganizerSession {
    pub source_dir: String,
    pub current_index: usize,
    pub processed_count: usize,
    pub start_time_secs: i64,
}
