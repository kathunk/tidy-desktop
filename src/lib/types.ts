export interface TimerInfo {
  assignment_id: number;
  role_id: number | null;
  assignment_label: string;
  role_label: string | null;
  started_at: string;
  paused_at: string | null;
  accumulated_seconds: number;
  status: "running" | "paused";
  elapsed_seconds: number;
}

export interface StopTimerResult {
  client_uuid: string;
  assignment_id: number;
  role_id: number | null;
  duration_minutes: number;
  date: string;
}

export interface Assignment {
  id: number;
  engagement_name: string;
  client_name: string;
  role_name: string | null;
  role_id: number | null;
  active: boolean;
}

export interface TimeEntry {
  id: number | null;
  client_uuid: string;
  server_id: number | null;
  assignment_id: number;
  role_id: number | null;
  duration_minutes: number;
  date: string;
  notes: string | null;
  synced: boolean;
}

export type View = "timer" | "entries" | "settings" | "login";
