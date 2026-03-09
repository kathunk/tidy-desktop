import { invoke } from "@tauri-apps/api/core";
import {
  getSyncQueue,
  removeSyncQueueItem,
  markEntrySynced,
  getSetting,
} from "./db";

let syncInProgress = false;

interface SyncResponse {
  status: number;
  body: string;
}

export async function replaySync(): Promise<{
  synced: number;
  failed: number;
}> {
  if (syncInProgress) return { synced: 0, failed: 0 };
  syncInProgress = true;

  let synced = 0;
  let failed = 0;

  try {
    const isOnline = await invoke<boolean>("auth_status");
    if (!isOnline) return { synced: 0, failed: 0 };

    const queue = await getSyncQueue();
    if (queue.length === 0) return { synced: 0, failed: 0 };

    const baseUrl =
      (await getSetting("api_base_url")) || "https://app.tidybuild.com";

    for (const item of queue) {
      try {
        const url = `${baseUrl}${item.endpoint}`;

        const response = await invoke<SyncResponse>("sync_http_request", {
          args: {
            method: item.method,
            url,
            body: item.payload,
          },
        });

        if (response.status >= 200 && response.status < 300) {
          // If POST with client_uuid, mark the local entry as synced
          if (item.method === "POST" && item.client_uuid) {
            try {
              const data = JSON.parse(response.body);
              if (data.id) {
                await markEntrySynced(item.client_uuid, data.id);
              }
            } catch {
              // Response body may not be JSON
            }
          }
          await removeSyncQueueItem(item.id);
          synced++;
        } else if (response.status === 409) {
          // Duplicate (client_uuid already on server) — safe to remove
          await removeSyncQueueItem(item.id);
          synced++;
        } else if (response.status >= 400 && response.status < 500) {
          // Client error — won't succeed on retry, remove
          await removeSyncQueueItem(item.id);
          failed++;
        } else {
          // Server error — keep in queue for retry
          failed++;
        }
      } catch {
        // Network error or Rust command failure — keep for retry
        failed++;
      }
    }
  } finally {
    syncInProgress = false;
  }

  return { synced, failed };
}

let syncInterval: number | null = null;

export function startPeriodicSync(intervalMs = 60000): void {
  if (syncInterval) return;
  syncInterval = window.setInterval(() => {
    replaySync().catch(() => {});
  }, intervalMs);

  // Also sync immediately on start
  replaySync().catch(() => {});
}

export function stopPeriodicSync(): void {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
}
