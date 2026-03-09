-- Timer state: persists running timer across app restarts
CREATE TABLE IF NOT EXISTS timer_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    assignment_id INTEGER NOT NULL,
    role_id INTEGER,
    assignment_label TEXT NOT NULL,
    role_label TEXT,
    started_at TEXT NOT NULL,
    paused_at TEXT,
    accumulated_seconds INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('running', 'paused')) DEFAULT 'running'
);

-- Time entries: local copy of time entries (synced with server)
CREATE TABLE IF NOT EXISTS time_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_uuid TEXT NOT NULL UNIQUE,
    server_id INTEGER,
    assignment_id INTEGER NOT NULL,
    role_id INTEGER,
    duration_minutes REAL NOT NULL,
    date TEXT NOT NULL,
    notes TEXT,
    synced INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sync queue: pending operations to replay when online
CREATE TABLE IF NOT EXISTS sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    method TEXT NOT NULL CHECK (method IN ('POST', 'PATCH', 'DELETE')),
    endpoint TEXT NOT NULL,
    payload TEXT,
    client_uuid TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Settings
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Cached assignments from the API
CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY,
    engagement_name TEXT NOT NULL,
    client_name TEXT NOT NULL,
    role_name TEXT,
    role_id INTEGER,
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
