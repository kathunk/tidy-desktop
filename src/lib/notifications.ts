import { invoke } from "@tauri-apps/api/core";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { getSetting } from "./db";

interface TidyNotification {
  id: string;
  title: string;
  body: string;
  url?: string;
  created_at: string;
}

let pollInterval: number | null = null;
let lastPollTime: string | null = null;

async function ensurePermission(): Promise<boolean> {
  let granted = await isPermissionGranted();
  if (!granted) {
    const permission = await requestPermission();
    granted = permission === "granted";
  }
  return granted;
}

async function pollNotifications(): Promise<void> {
  try {
    const isAuthed = await invoke<boolean>("auth_status");
    if (!isAuthed) return;

    const baseUrl =
      (await getSetting("api_base_url")) || "https://app.tidybuild.com";
    const since = lastPollTime || new Date(Date.now() - 86400000).toISOString();

    const response = await invoke<{ status: number; body: string }>(
      "sync_http_request",
      {
        args: {
          method: "GET",
          url: `${baseUrl}/api/notifications?since=${encodeURIComponent(since)}`,
          body: null,
        },
      }
    );

    if (response.status === 200) {
      const notifications: TidyNotification[] = JSON.parse(response.body);

      if (notifications.length > 0) {
        const hasPermission = await ensurePermission();

        for (const notification of notifications) {
          if (hasPermission) {
            sendNotification({
              title: notification.title,
              body: notification.body,
            });
          }
        }

        // Update last poll time to latest notification
        const latest = notifications[notifications.length - 1];
        lastPollTime = latest.created_at;
      }
    }

    // Update last poll time even if no notifications
    if (!lastPollTime) {
      lastPollTime = new Date().toISOString();
    }
  } catch {
    // Network error or API not available — silently retry next interval
  }
}

export function startNotificationPolling(intervalMs = 120000): void {
  if (pollInterval) return;

  // Poll every 2 minutes by default
  pollInterval = window.setInterval(pollNotifications, intervalMs);

  // Initial poll after a short delay
  setTimeout(pollNotifications, 5000);
}

export function stopNotificationPolling(): void {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
}
