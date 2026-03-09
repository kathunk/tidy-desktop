use crate::api::TidyApiClient;
use crate::timer::{Timer, TimerInfo, TimerManager, TimerStatus};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::State;
use uuid::Uuid;

pub struct ApiState(pub Mutex<TidyApiClient>);

// --- Arg/Result types ---

#[derive(Debug, Serialize, Deserialize)]
pub struct StartTimerArgs {
    pub assignment_id: i64,
    pub role_id: Option<i64>,
    pub assignment_label: String,
    pub role_label: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RestoreTimerArgs {
    pub assignment_id: i64,
    pub role_id: Option<i64>,
    pub assignment_label: String,
    pub role_label: Option<String>,
    pub started_at: String,
    pub paused_at: Option<String>,
    pub accumulated_seconds: i64,
    pub status: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct StopTimerResult {
    pub client_uuid: String,
    pub assignment_id: i64,
    pub role_id: Option<i64>,
    pub duration_minutes: f64,
    pub date: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AuthArgs {
    pub token: String,
    pub base_url: Option<String>,
}

// --- Timer Commands ---

#[tauri::command]
pub fn timer_start(
    args: StartTimerArgs,
    timer_manager: State<'_, TimerManager>,
) -> Result<TimerInfo, String> {
    let mut current = timer_manager.current.lock().map_err(|e| e.to_string())?;
    if current.is_some() {
        return Err("A timer is already running. Stop it first.".to_string());
    }
    let timer = Timer::new(
        args.assignment_id,
        args.role_id,
        args.assignment_label,
        args.role_label,
    );
    let info = timer.to_info();
    *current = Some(timer);
    Ok(info)
}

#[tauri::command]
pub fn timer_restore(
    args: RestoreTimerArgs,
    timer_manager: State<'_, TimerManager>,
) -> Result<TimerInfo, String> {
    let mut current = timer_manager.current.lock().map_err(|e| e.to_string())?;

    let started_at = DateTime::parse_from_rfc3339(&args.started_at)
        .map_err(|e| format!("Invalid started_at: {}", e))?
        .with_timezone(&Utc);

    let paused_at = match &args.paused_at {
        Some(s) => Some(
            DateTime::parse_from_rfc3339(s)
                .map_err(|e| format!("Invalid paused_at: {}", e))?
                .with_timezone(&Utc),
        ),
        None => None,
    };

    let status = match args.status.as_str() {
        "running" => TimerStatus::Running,
        "paused" => TimerStatus::Paused,
        other => return Err(format!("Invalid status: {}", other)),
    };

    let timer = Timer::restore(
        args.assignment_id,
        args.role_id,
        args.assignment_label,
        args.role_label,
        started_at,
        paused_at,
        args.accumulated_seconds,
        status,
    );
    let info = timer.to_info();
    *current = Some(timer);
    Ok(info)
}

#[tauri::command]
pub fn timer_pause(timer_manager: State<'_, TimerManager>) -> Result<TimerInfo, String> {
    let mut current = timer_manager.current.lock().map_err(|e| e.to_string())?;
    match current.as_mut() {
        Some(timer) => {
            timer.pause();
            Ok(timer.to_info())
        }
        None => Err("No timer is running.".to_string()),
    }
}

#[tauri::command]
pub fn timer_resume(timer_manager: State<'_, TimerManager>) -> Result<TimerInfo, String> {
    let mut current = timer_manager.current.lock().map_err(|e| e.to_string())?;
    match current.as_mut() {
        Some(timer) => {
            timer.resume();
            Ok(timer.to_info())
        }
        None => Err("No timer is running.".to_string()),
    }
}

#[tauri::command]
pub fn timer_stop(timer_manager: State<'_, TimerManager>) -> Result<StopTimerResult, String> {
    let mut current = timer_manager.current.lock().map_err(|e| e.to_string())?;
    match current.take() {
        Some(timer) => {
            let duration_minutes = timer.stop();
            Ok(StopTimerResult {
                client_uuid: Uuid::new_v4().to_string(),
                assignment_id: timer.assignment_id,
                role_id: timer.role_id,
                duration_minutes,
                date: Utc::now().format("%Y-%m-%d").to_string(),
            })
        }
        None => Err("No timer is running.".to_string()),
    }
}

#[tauri::command]
pub fn timer_status(timer_manager: State<'_, TimerManager>) -> Result<Option<TimerInfo>, String> {
    let current = timer_manager.current.lock().map_err(|e| e.to_string())?;
    Ok(current.as_ref().map(|t| t.to_info()))
}

// --- Auth Commands ---

#[tauri::command]
pub fn auth_login(args: AuthArgs, api_state: State<'_, ApiState>) -> Result<(), String> {
    let mut api = api_state.0.lock().map_err(|e| e.to_string())?;
    if let Some(base_url) = args.base_url {
        *api = TidyApiClient::new(base_url);
    }
    api.set_token(args.token);
    Ok(())
}

#[tauri::command]
pub fn auth_status(api_state: State<'_, ApiState>) -> Result<bool, String> {
    let api = api_state.0.lock().map_err(|e| e.to_string())?;
    Ok(api.is_authenticated())
}

// --- API Proxy Commands ---

#[tauri::command]
pub async fn fetch_assignments(
    api_state: State<'_, ApiState>,
) -> Result<Vec<crate::api::ApiAssignment>, String> {
    let api = api_state.0.lock().map_err(|e| e.to_string())?.clone();
    api.get_assignments().await
}

#[tauri::command]
pub fn generate_uuid() -> String {
    Uuid::new_v4().to_string()
}

/// Subtract seconds from the running timer (used for idle time adjustment)
#[tauri::command]
pub fn timer_subtract(
    seconds: i64,
    timer_manager: State<'_, TimerManager>,
) -> Result<TimerInfo, String> {
    let mut current = timer_manager.current.lock().map_err(|e| e.to_string())?;
    match current.as_mut() {
        Some(timer) => {
            timer.accumulated_seconds = (timer.accumulated_seconds - seconds).max(0);
            Ok(timer.to_info())
        }
        None => Err("No timer is running.".to_string()),
    }
}

// --- Sync Commands ---

#[derive(Debug, Serialize, Deserialize)]
pub struct SyncRequestArgs {
    pub method: String,
    pub url: String,
    pub body: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SyncResponse {
    pub status: u16,
    pub body: String,
}

#[tauri::command]
pub async fn sync_http_request(
    args: SyncRequestArgs,
    api_state: State<'_, ApiState>,
) -> Result<SyncResponse, String> {
    let token = {
        let api = api_state.0.lock().map_err(|e| e.to_string())?;
        if !api.is_authenticated() {
            return Err("Not authenticated".to_string());
        }
        api.token().ok_or("No token")?.to_string()
    };

    let client = reqwest::Client::new();
    let mut req = match args.method.as_str() {
        "POST" => client.post(&args.url),
        "PATCH" => client.patch(&args.url),
        "DELETE" => client.delete(&args.url),
        "GET" => client.get(&args.url),
        other => return Err(format!("Unsupported method: {}", other)),
    };

    req = req
        .header("Authorization", format!("Bearer {}", token))
        .header("Content-Type", "application/json");

    if let Some(body) = &args.body {
        req = req.body(body.clone());
    }

    let resp = req.send().await.map_err(|e| e.to_string())?;
    let status = resp.status().as_u16();
    let body = resp.text().await.unwrap_or_default();

    Ok(SyncResponse { status, body })
}

// --- Idle Commands ---

#[tauri::command]
pub fn get_idle_seconds() -> u64 {
    crate::idle::get_idle_seconds()
}

// --- Tray Commands ---

#[tauri::command]
pub fn update_tray_tooltip(app: tauri::AppHandle, tooltip: String) {
    crate::tray::update_tooltip(&app, &tooltip);
}
