# Sortie User Guide

## Getting Started

Welcome! This guide covers the core features available in the app.

## Sorting Clips

1. Choose a folder, drop one on the window, or pick a recent one. Sortie lists its MP4 and MOV files.
2. Each clip plays in turn. Press an arrow key, drag the picture, or click a destination below it.
3. When every clip is sorted, a summary shows what went where. Skipped clips can be reviewed again.

| Direction | Default action                      |
| --------- | ----------------------------------- |
| Left      | Move to `B-Roll`                    |
| Up        | Skip, the file stays where it is    |
| Down      | Move to `_Trash`, nothing is erased |
| Right     | Move to `A-Roll`                    |

Change these under **Swipe actions** (Cmd/Ctrl+.). A folder name creates a folder beside your clips. Browse to use a folder anywhere else, including another drive.

- **Same name**: if the destination already has a clip with that name, the new one becomes `clip (2).mov`.
- **Undo**: press Z for the last clip, or use the undo button beside any clip in the **Sorted** list.
- **Queue**: click any clip to sort it next.

## Suggestions

Sortie can look at your clips and suggest where each one goes. Choose **Turn on suggestions** beside a clip, or open **Preferences → Suggestions**. An 85 MB model downloads once. Your clips stay on your computer.

- **Accept**: the suggested destination is outlined. Press Enter to use it, or any arrow key to decide yourself.
- **Learning**: after a few clips in at least two places, Sortie suggests the same places for similar clips. **Forget my choices** in Preferences starts over.
- **Blurry clips** are marked in the queue and suggested for the trash.
- **Similar takes** of the clip you are watching are listed with the best picture first.
- **Search** the queue by file name or by what is in the clip, such as `beach` or `dog`. The words are in English.
- **Sort by suggestion**, above the queue, lists every suggestion. Untick any you disagree with, then sort the rest together. **Put back** undoes all of them.

### Decision Model

With an extra model, Sortie can suggest folders before you have sorted anything.

1. Install [llama.cpp](https://github.com/ggml-org/llama.cpp), version b13377 or newer.
2. In **Preferences → Suggestions**, turn on **Suggest folders by what belongs in them**, then copy the command and run it in a terminal. It downloads about 2 GB the first time. Leave the terminal open.
3. Choose **Check connection**.
4. Under **Swipe actions** (Cmd/Ctrl+.), describe what belongs in each folder, for example "people talking to the camera". Folder names such as `A-Roll` say too little on their own.

## Keyboard Shortcuts

### Sorting and Playback

| Key        | Action                     |
| ---------- | -------------------------- |
| Arrow keys | Sort the clip              |
| Enter      | Accept the suggestion      |
| Z          | Undo last sort             |
| Cmd/Ctrl+O | Open a folder              |
| Cmd/Ctrl+. | Edit swipe actions         |
| Space or K | Play or pause              |
| J / L      | Back or forward 5 seconds  |
| , / .      | Step one frame             |
| 1 to 5     | Speed, 0.25x to 2x         |
| M          | Mute or unmute             |
| ?          | Show or hide the shortcuts |

### Global Shortcuts

| Shortcut        | Mac          | Windows/Linux | Action                |
| --------------- | ------------ | ------------- | --------------------- |
| Command Palette | Cmd+K        | Ctrl+K        | Open command palette  |
| Preferences     | Cmd+,        | Ctrl+,        | Open preferences      |
| Quick Pane      | Configurable | Configurable  | Open quick entry pane |
| Left Sidebar    | Cmd+1        | Ctrl+1        | Toggle left sidebar   |
| Right Sidebar   | Cmd+2        | Ctrl+2        | Toggle right sidebar  |

## Core Features

### Command Palette

Press **Cmd+K** to open the command palette - a quick way to find and run any action. Start typing to search through available commands.

### Quick Pane

The Quick Pane is a small floating window that can be summoned with a global keyboard shortcut, even when the app is in the background. Use it for quick data entry or actions without switching to the main window.

Configure the Quick Pane shortcut in **Preferences → Keyboard Shortcuts**.

### Preferences

Press **Cmd+,** to open preferences:

- **Theme**: Light, Dark, or System
- **Language**: Select your preferred language
- **Suggestions**: Clip analysis and the decision model
- **Keyboard Shortcuts**: Customize the Quick Pane shortcut

### Native Menus

Access features from the menu bar:

- **App Menu**: About, Check for Updates, Preferences, Quit
- **View Menu**: Toggle sidebars

All menu items have keyboard shortcuts and are also available in the command palette.

## Layout

- **Title Bar**: Window controls and app title
- **Left Sidebar**: Collapsible panel (Cmd+1)
- **Main Content**: Primary app content
- **Right Sidebar**: Collapsible panel (Cmd+2)

## Updates

The app checks for updates automatically:

- Manual check: App menu → Check for Updates
- Updates download from GitHub releases
- You'll be notified when updates are available

---

_This user guide should be expanded as new features are added to the app._
