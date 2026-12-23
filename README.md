<p align="center">
  <img width="150" height="150" src="public/Icon512.png" alt="Sortie Logo">
  <h1 align="center">Sortie</h1>
  <p align="center">
    A native video organizer built with Tauri and React
    <br />
    <strong>Speed up your editing workflow with swipe-to-organize</strong>
  </p>
  <p align="center">
    <a href="https://github.com/fav-devs/sortie">
      <img src="https://img.shields.io/static/v1?label=Core&message=Rust&color=DEA584" />
    </a>
    <a href="https://github.com/fav-devs/sortie">
      <img src="https://img.shields.io/static/v1?label=Frontend&message=React&color=61DAFB" />
    </a>
    <a href="https://github.com/fav-devs/sortie/blob/main/LICENSE">
      <img src="https://img.shields.io/static/v1?label=Licence&message=MIT&color=000" />
    </a>
  </p>
</p>

Sortie is an open-source, cross-platform video organizer designed to help content creators, editors, and filmmakers rapidly categorize hundreds of raw clips using intuitive swipe gestures.

Organize your footage across folders, separate A-roll from B-roll, and identify trash takes in minutes rather than hours. Built with a performance-first mindset on Rust and Tauri.

![Sorting a folder of clips. The clip on stage plays in the middle, with four destinations below it and one of them suggested.](docs/images/sorting.webp)

## The Problem

Modern content creation generates massive amounts of raw footage. Professional editors and creators spend hours manually scrubbing through clips in traditional NLEs (Non-Linear Editors) just to perform the initial "selects" process.

Current media management tools are either too complex (overkill for simple sorting) or too slow (lack of hardware acceleration or intuitive UX). The cognitive load of switching between files, folders, and a player makes the first stage of editing—sorting—the most tedious.

## The Vision

Sortie is the "Tinder for Media"—a high-performance desktop application that turns the tedious task of sorting footage into a rapid-fire session. By mapping simple gestures or keys to file operations, Sortie enables editors to "flow" through their footage.

Our goal is to build a lightweight, native utility that lives outside the heavy NLE environment but integrates seamlessly with existing workflows by handling the file organization on disk before you even import the first clip into your project.

## How It Works

Sortie treats your raw footage as a queue. Each clip is presented one-by-one with hardware-accelerated playback. You make a decision, and Sortie handles the rest:

1. **Open a folder.** Choose one, drop it on the window, or pick a recent one.
2. **Sort each clip.** Press an arrow key, drag the picture, or click a destination. The next clip starts right away.
3. **Change your mind.** Press Z to undo the last clip, or put any earlier one back from the sorted list. Trash is a `_Trash` folder beside your clips, so nothing is erased.

| Key        | Action                | Key        | Action             |
| ---------- | --------------------- | ---------- | ------------------ |
| Arrow keys | Sort the clip         | Space or K | Play or pause      |
| Enter      | Accept the suggestion | J / L      | Back or forward 5s |
| Z          | Undo                  | , / .      | Step one frame     |
| Cmd/Ctrl+O | Open a folder         | 1 to 5     | Playback speed     |
| Cmd/Ctrl+. | Edit swipe actions    | ?          | Show all shortcuts |

The [user guide](docs/userguide/userguide.md) covers everything else.

---

## Suggestions

Sortie can look at your clips and suggest where each one goes. It runs on your computer, is off until you turn it on, and never moves a clip by itself.

| Sort the whole queue at once                                                                                 | Tell it what belongs in each folder                                                                         |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| ![A list of suggested destinations, each with a checkbox and a reason.](docs/images/sort-by-suggestion.webp) | ![Swipe actions, with a folder and a short description for each arrow key.](docs/images/swipe-actions.webp) |

- **Learns from you**: similar clips are suggested for the places you sent earlier ones.
- **Flags blurry clips** and groups similar takes, with the best picture first.
- **Search by content**: find `beach` or `dog` in the queue, not just file names.

To start, choose **Turn on suggestions** beside a clip. An 85 MB model downloads once. An optional [decision model](docs/userguide/userguide.md#decision-model) picks folders from your descriptions, before you have sorted anything.

---

## Core Features

| Feature               | Description                                                          |
| --------------------- | -------------------------------------------------------------------- |
| **Swipe-to-Organize** | Four directions, each mapped to any folder, the trash or skip.       |
| **Keyboard Focused**  | Sort, scrub, step frames, change speed and undo without the mouse.   |
| **Undo Any Clip**     | Put back the last clip or any earlier one from the sorted list.      |
| **Safe Moves**        | Never overwrites a clip with the same name, and works across drives. |
| **Player**            | Hardware-accelerated playback at 0.25x to 2x.                        |
| **Session Summary**   | See what went where, then review the clips you skipped.              |
| **Suggestions**       | On-device analysis, bulk sorting and search by content.              |
| **Light and Dark**    | Follows your system, or choose one.                                  |
| **Cross-Platform**    | macOS and Windows. Linux can sort clips but not play them yet.       |
| **Languages**         | English, French and Arabic.                                          |

| Light theme                                                                | Session summary                                                                       |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ![The sorting workspace in the light theme.](docs/images/light-theme.webp) | ![A summary of how many clips went to each folder.](docs/images/session-summary.webp) |

---

## Tech Stack

**Core (Backend)**

- **Rust** - High-performance filesystem operations and application logic.
- **Tauri 2** - Secure, lightweight cross-platform desktop shell.
- **Specta** - Type-safe communication between Rust and TypeScript.

**Interface (Frontend)**

- **React 19** - Modern UI framework with Concurrent Mode.
- **Tailwind CSS v4** - Styling with utility-first classes and CSS variables.
- **Zustand** - Lightweight state management for UI and organizer state.
- **shadcn/ui** - Highly accessible, unstyled components.
- **Lucide React** - High-quality icon set.
- **i18next** - Localization and internationalization framework.

**On-device AI (optional)**

- **[Eye](https://desertant.com/models/eye/)** by Desert Ant Labs - Tags, sharpness and similarity, inside the app.
- **[d1-2B](https://huggingface.co/LiquidAI/d1-2B)** by Liquid AI - Picks a folder from its description, through llama.cpp.

**Development Patterns**

- **Local-first** - All data and operations remain on your machine.
- **Separation of Concerns** - Clean split between UI logic and native system commands.
- **Safe I/O** - Atomic file moves and error handling on the Rust side.

---

## Project Structure

```
sortie/
├── src-tauri/             # Rust Backend (Tauri)
│   ├── src/
│   │   ├── commands/      # Tauri command implementations
│   │   ├── lib.rs         # Application entry and setup
│   │   └── types.rs       # Shared data models
│   └── tauri.conf.json    # Application configuration
├── src/                   # React Frontend
│   ├── components/        # UI Components (Layout, Organizer, etc.)
│   ├── hooks/             # Custom React Hooks
│   ├── lib/               # Utility functions and bindings
│   ├── store/             # Global state (Zustand)
│   └── main.tsx           # Frontend entry point
├── locales/               # I18n translation files
├── docs/                  # Documentation and PRDs
└── public/                # Static assets
```

---

## Getting Started

### Prerequisites

- **Rust** 1.82+ ([rustup.rs](https://rustup.rs/))
- **Node.js** 20+ ([nodejs.org](https://nodejs.org/))

### Quick Start

```bash
# Clone the repository
git clone https://github.com/fav-devs/sortie
cd sortie

# Install dependencies
npm install

# Run the app in development mode
npm run tauri dev
```

### Development Commands

```bash
# Run lints
npm run lint

# Run type checks
npm run typecheck

# Generate TypeScript bindings from Rust
npm run rust:bindings

# Run every check and test
npm run check:all
```

---

## Privacy & Security

Sortie is **offline-first**. Your media does not leave your device.

- **No Tracking**: Sortie collects no telemetry or analytics.
- **Local AI**: Suggestions are off until you turn them on. The Eye model then downloads once and contacts Desert Ant Labs to check its licence. No pictures or file names are sent.
- **No Cloud Required**: Works entirely with local folders.
- **Secure Commands**: All filesystem operations are gated through Tauri's scoped IPC.

---

## Get Involved

- **Star the repo** to show your support.
- **Open an issue** for bugs or feature requests.
- **Contribute** - Check out our [Contributing Guide](docs/CONTRIBUTING.md).

<sub>Photos in the screenshots are from [Unsplash](https://unsplash.com/license).</sub>

Distributed under the MIT License. See `LICENSE` for more information.
