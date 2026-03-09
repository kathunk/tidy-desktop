import Database from "@tauri-apps/plugin-sql";
import { TimeEntry, TimerInfo } from "./types";

let db: Database | null = null;

async function getDb(): Promise<Database> {
  if (!db) {
    db = await Database.load("sqlite:tidy.db");
  }
  return db;
}

// --- Timer State Persistence ---

export async function saveTimerState(timer: TimerInfo): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM timer_state");
  await d.execute(
    `INSERT INTO timer_state (id, assignment_id, role_id, assignment_label, role_label, started_at, paused_at, accumulated_seconds, status)
     VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      timer.assignment_id,
      timer.role_id,
      timer.assignment_label,
      timer.role_label,
      timer.started_at,
      timer.paused_at,
      timer.accumulated_seconds,
      timer.status,
    ]
  );
}

export async function clearTimerState(): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM timer_state");
}

interface TimerStateRow {
  assignment_id: number;
  role_id: number | null;
  assignment_label: string;
  role_label: string | null;
  started_at: string;
  paused_at: string | null;
  accumulated_seconds: number;
  status: string;
}

export async function loadTimerState(): Promise<TimerStateRow | null> {
  const d = await getDb();
  const rows = await d.select<TimerStateRow[]>(
    "SELECT assignment_id, role_id, assignment_label, role_label, started_at, paused_at, accumulated_seconds, status FROM timer_state WHERE id = 1"
  );
  return rows.length > 0 ? rows[0] : null;
}

// --- Time Entries ---

interface TimeEntryRow {
  id: number;
  client_uuid: string;
  server_id: number | null;
  assignment_id: number;
  role_id: number | null;
  duration_minutes: number;
  date: string;
  notes: string | null;
  synced: number;
  created_at: string;
  updated_at: string;
}

function rowToEntry(row: TimeEntryRow): TimeEntry {
  return {
    id: row.id,
    client_uuid: row.client_uuid,
    server_id: row.server_id,
    assignment_id: row.assignment_id,
    role_id: row.role_id,
    duration_minutes: row.duration_minutes,
    date: row.date,
    notes: row.notes,
    synced: row.synced === 1,
  };
}

export async function createTimeEntry(entry: {
  client_uuid: string;
  assignment_id: number;
  role_id: number | null;
  duration_minutes: number;
  date: string;
  notes: string | null;
}): Promise<void> {
  const d = await getDb();
  await d.execute(
    `INSERT INTO time_entries (client_uuid, assignment_id, role_id, duration_minutes, date, notes)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      entry.client_uuid,
      entry.assignment_id,
      entry.role_id,
      entry.duration_minutes,
      entry.date,
      entry.notes,
    ]
  );
}

export async function updateTimeEntry(
  clientUuid: string,
  updates: {
    duration_minutes?: number;
    date?: string;
    notes?: string | null;
  }
): Promise<void> {
  const d = await getDb();
  const setClauses: string[] = [];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (updates.duration_minutes !== undefined) {
    setClauses.push(`duration_minutes = $${paramIndex++}`);
    params.push(updates.duration_minutes);
  }
  if (updates.date !== undefined) {
    setClauses.push(`date = $${paramIndex++}`);
    params.push(updates.date);
  }
  if (updates.notes !== undefined) {
    setClauses.push(`notes = $${paramIndex++}`);
    params.push(updates.notes);
  }

  if (setClauses.length === 0) return;

  setClauses.push(`updated_at = datetime('now')`);
  setClauses.push(`synced = 0`);
  params.push(clientUuid);

  await d.execute(
    `UPDATE time_entries SET ${setClauses.join(", ")} WHERE client_uuid = $${paramIndex}`,
    params
  );
}

export async function deleteTimeEntry(clientUuid: string): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM time_entries WHERE client_uuid = $1", [
    clientUuid,
  ]);
}

export async function getTimeEntries(limit = 50): Promise<TimeEntry[]> {
  const d = await getDb();
  const rows = await d.select<TimeEntryRow[]>(
    "SELECT * FROM time_entries ORDER BY date DESC, created_at DESC LIMIT $1",
    [limit]
  );
  return rows.map(rowToEntry);
}

export async function getUnsyncedEntries(): Promise<TimeEntry[]> {
  const d = await getDb();
  const rows = await d.select<TimeEntryRow[]>(
    "SELECT * FROM time_entries WHERE synced = 0 ORDER BY created_at ASC"
  );
  return rows.map(rowToEntry);
}

export async function markEntrySynced(
  clientUuid: string,
  serverId: number
): Promise<void> {
  const d = await getDb();
  await d.execute(
    "UPDATE time_entries SET synced = 1, server_id = $1 WHERE client_uuid = $2",
    [serverId, clientUuid]
  );
}

// --- Sync Queue ---

export async function addToSyncQueue(item: {
  method: "POST" | "PATCH" | "DELETE";
  endpoint: string;
  payload?: string;
  client_uuid?: string;
}): Promise<void> {
  const d = await getDb();
  await d.execute(
    `INSERT INTO sync_queue (method, endpoint, payload, client_uuid)
     VALUES ($1, $2, $3, $4)`,
    [item.method, item.endpoint, item.payload ?? null, item.client_uuid ?? null]
  );
}

interface SyncQueueRow {
  id: number;
  method: string;
  endpoint: string;
  payload: string | null;
  client_uuid: string | null;
  created_at: string;
}

export async function getSyncQueue(): Promise<SyncQueueRow[]> {
  const d = await getDb();
  return d.select<SyncQueueRow[]>(
    "SELECT * FROM sync_queue ORDER BY created_at ASC"
  );
}

export async function removeSyncQueueItem(id: number): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM sync_queue WHERE id = $1", [id]);
}

// --- Settings ---

export async function getSetting(key: string): Promise<string | null> {
  const d = await getDb();
  const rows = await d.select<{ value: string }[]>(
    "SELECT value FROM settings WHERE key = $1",
    [key]
  );
  return rows.length > 0 ? rows[0].value : null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const d = await getDb();
  await d.execute(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT(key) DO UPDATE SET value = $2`,
    [key, value]
  );
}

// --- Cached Assignments ---

export interface CachedAssignment {
  id: number;
  engagement_name: string;
  client_name: string;
  role_name: string | null;
  role_id: number | null;
  active: boolean;
}

export async function cacheAssignments(
  assignments: CachedAssignment[]
): Promise<void> {
  const d = await getDb();
  await d.execute("DELETE FROM assignments");
  for (const a of assignments) {
    await d.execute(
      `INSERT INTO assignments (id, engagement_name, client_name, role_name, role_id, active)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [a.id, a.engagement_name, a.client_name, a.role_name, a.role_id, a.active ? 1 : 0]
    );
  }
}

export async function getCachedAssignments(): Promise<CachedAssignment[]> {
  const d = await getDb();
  const rows = await d.select<{
    id: number;
    engagement_name: string;
    client_name: string;
    role_name: string | null;
    role_id: number | null;
    active: number;
  }[]>("SELECT * FROM assignments WHERE active = 1 ORDER BY client_name, engagement_name");
  return rows.map((r) => ({ ...r, active: r.active === 1 }));
}
