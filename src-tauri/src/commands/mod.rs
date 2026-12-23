//! Tauri command handlers organized by domain.
//!
//! Each submodule contains related commands and their helper functions.
//! Import specific commands via their submodule (e.g., `commands::preferences::greet`).

pub mod decision;
pub mod library;
pub mod notifications;
pub mod organizer;
pub mod preferences;
pub mod quick_pane;
pub mod recovery;
