#![allow(dead_code)]

mod api;
mod commands;
mod db;
mod idle;
mod timer;
mod tray;

use api::TidyApiClient;
use commands::ApiState;
use std::sync::Mutex;
use timer::TimerManager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(
            tauri_plugin_sql::Builder::new()
                .add_migrations("sqlite:tidy.db", db::migrations())
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .manage(TimerManager::new())
        .manage(ApiState(Mutex::new(TidyApiClient::new(
            "https://app.tidybuild.com".to_string(),
        ))))
        .invoke_handler(tauri::generate_handler![
            commands::timer_start,
            commands::timer_restore,
            commands::timer_pause,
            commands::timer_resume,
            commands::timer_stop,
            commands::timer_status,
            commands::auth_login,
            commands::auth_status,
            commands::fetch_assignments,
            commands::generate_uuid,
            commands::update_tray_tooltip,
            commands::timer_subtract,
            commands::sync_http_request,
            commands::get_idle_seconds,
        ])
        .setup(|app| {
            tray::setup_tray(app)?;

            // Hide from dock on macOS (menu bar only app)
            #[cfg(target_os = "macos")]
            {
                app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
