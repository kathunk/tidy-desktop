# Tidy Desktop Time Tracker

macOS menu bar app built with Tauri v2 + React + TypeScript.

## Architecture

- **Backend**: Rust (Tauri v2) — `src-tauri/`
  - `lib.rs` — App setup, plugin registration, tray configuration
  - `tray.rs` — System tray icon and click-to-toggle window
  - `timer.rs` — In-memory timer with start/stop/pause/resume
  - `commands.rs` — Tauri commands exposed to frontend
  - `api.rs` — HTTP client for Tidy API (`app.tidybuild.com`)
  - `db.rs` — Database types and SQLite migration definitions
- **Frontend**: React + TypeScript — `src/`
  - `App.tsx` — Main app with nav (Timer / Entries / Settings)
  - `components/` — TimerView, EntriesView, ManualEntry, LoginView, SettingsView
  - `hooks/useTimer.ts` — Timer state hook with 1s display updates
  - `lib/types.ts` — Shared TypeScript types
  - `lib/format.ts` — Duration formatting helpers
- **Database**: SQLite via `tauri-plugin-sql` — `migrations/001_init.sql`

## Commands

```bash
npm run tauri dev          # Dev mode with hot reload
npm run tauri build        # Production build
source "$HOME/.cargo/env"  # If cargo not in PATH
```

## Key Design Decisions

- Menu bar only app (no dock icon) — uses `ActivationPolicy::Accessory`
- Window hides on focus loss, toggles on tray click
- Timer state in-memory with planned SQLite persistence for crash recovery
- All time entries use `client_uuid` for idempotent sync
- Offline-first: entries queued locally, synced when online
- Idle detection is opt-in only, uses system idle time (no surveillance)

## Linear Issues (THU team, "Tidy desktop time tracker" project)

- THU-1617: Timer start/stop/pause (P2)
- THU-1618: Edit and manual time entry (P3)
- THU-1619: Offline sync (P3)
- THU-1620: Idle detection (P4)
- THU-1621: Tidy notifications channel (P3)
- THU-1622: Auto-update (P4)
