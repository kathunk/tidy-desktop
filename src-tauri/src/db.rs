use serde::{Deserialize, Serialize};
use tauri_plugin_sql::{Migration, MigrationKind};

pub fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "Initial schema",
        sql: include_str!("../migrations/001_init.sql"),
        kind: MigrationKind::Up,
    }]
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TimerState {
    pub assignment_id: i64,
    pub role_id: Option<i64>,
    pub assignment_label: String,
    pub role_label: Option<String>,
    pub started_at: String,
    pub paused_at: Option<String>,
    pub accumulated_seconds: i64,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TimeEntry {
    pub id: Option<i64>,
    pub client_uuid: String,
    pub server_id: Option<i64>,
    pub assignment_id: i64,
    pub role_id: Option<i64>,
    pub duration_minutes: f64,
    pub date: String,
    pub notes: Option<String>,
    pub synced: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Assignment {
    pub id: i64,
    pub engagement_name: String,
    pub client_name: String,
    pub role_name: Option<String>,
    pub role_id: Option<i64>,
    pub active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncQueueItem {
    pub id: i64,
    pub method: String,
    pub endpoint: String,
    pub payload: Option<String>,
    pub client_uuid: Option<String>,
}
