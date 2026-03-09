use tauri::{
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

const TRAY_ID: &str = "tidy-tray";

pub fn setup_tray(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let _tray = TrayIconBuilder::with_id(TRAY_ID)
        .icon(app.default_window_icon().unwrap().clone())
        .icon_as_template(true)
        .tooltip("Tidy")
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(window) = app.get_webview_window("main") {
                    if window.is_visible().unwrap_or(false) {
                        let _ = window.hide();
                    } else {
                        // Position window near the tray icon
                        if let Ok(Some(tray_rect)) = tray.rect() {
                            let (tray_x, tray_y) = match tray_rect.position {
                                tauri::Position::Logical(p) => (p.x, p.y),
                                tauri::Position::Physical(p) => (p.x as f64, p.y as f64),
                            };
                            let tray_h = match tray_rect.size {
                                tauri::Size::Logical(s) => s.height,
                                tauri::Size::Physical(s) => s.height as f64,
                            };
                            let window_width = 360.0;
                            let x = tray_x - (window_width / 2.0);
                            let y = tray_y + tray_h;

                            let _ = window.set_position(tauri::Position::Logical(
                                tauri::LogicalPosition::new(x, y),
                            ));
                        }
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            }
        })
        .build(app)?;

    // Hide the window initially and focus-loss behavior
    if let Some(window) = app.get_webview_window("main") {
        let window_clone = window.clone();
        window.on_window_event(move |event| {
            if let tauri::WindowEvent::Focused(false) = event {
                let _ = window_clone.hide();
            }
        });
    }

    Ok(())
}

/// Update the tray tooltip text (called from a command)
pub fn update_tooltip(app: &tauri::AppHandle, tooltip: &str) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(tooltip));
    }
}
