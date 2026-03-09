import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { TimerInfo, StopTimerResult } from "../lib/types";
import { formatDuration } from "../lib/format";
import {
  saveTimerState,
  clearTimerState,
  loadTimerState,
  createTimeEntry,
  addToSyncQueue,
} from "../lib/db";

export function useTimer() {
  const [timer, setTimer] = useState<TimerInfo | null>(null);
  const [displaySeconds, setDisplaySeconds] = useState(0);
  const intervalRef = useRef<number | null>(null);
  const restoredRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    try {
      const status = await invoke<TimerInfo | null>("timer_status");
      setTimer(status);
      if (status) {
        setDisplaySeconds(status.elapsed_seconds);
      }
    } catch {
      // Timer not available
    }
  }, []);

  // Restore timer from SQLite on first mount
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    (async () => {
      const saved = await loadTimerState();
      if (saved) {
        try {
          const info = await invoke<TimerInfo>("timer_restore", {
            args: {
              assignment_id: saved.assignment_id,
              role_id: saved.role_id,
              assignment_label: saved.assignment_label,
              role_label: saved.role_label,
              started_at: saved.started_at,
              paused_at: saved.paused_at,
              accumulated_seconds: saved.accumulated_seconds,
              status: saved.status,
            },
          });
          setTimer(info);
          setDisplaySeconds(info.elapsed_seconds);
        } catch {
          // Restore failed (e.g. timer already running), clear stale state
          await clearTimerState();
        }
      }
    })();
  }, []);

  // Tick display every second when running
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (timer?.status === "running") {
      intervalRef.current = window.setInterval(() => {
        setDisplaySeconds((prev) => {
          const next = prev + 1;
          // Update tray tooltip with elapsed time
          invoke("update_tray_tooltip", {
            tooltip: `Tidy — ${formatDuration(next)}`,
          }).catch(() => {});
          return next;
        });
      }, 1000);
    } else if (!timer) {
      invoke("update_tray_tooltip", { tooltip: "Tidy" }).catch(() => {});
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [timer?.status]);

  // Sync with backend every 30 seconds
  useEffect(() => {
    const sync = setInterval(fetchStatus, 30000);
    return () => clearInterval(sync);
  }, [fetchStatus]);

  const start = useCallback(
    async (
      assignmentId: number,
      roleId: number | null,
      assignmentLabel: string,
      roleLabel: string | null
    ) => {
      const info = await invoke<TimerInfo>("timer_start", {
        args: {
          assignment_id: assignmentId,
          role_id: roleId,
          assignment_label: assignmentLabel,
          role_label: roleLabel,
        },
      });
      setTimer(info);
      setDisplaySeconds(info.elapsed_seconds);
      await saveTimerState(info);
      return info;
    },
    []
  );

  const pause = useCallback(async () => {
    const info = await invoke<TimerInfo>("timer_pause");
    setTimer(info);
    setDisplaySeconds(info.elapsed_seconds);
    await saveTimerState(info);
    return info;
  }, []);

  const resume = useCallback(async () => {
    const info = await invoke<TimerInfo>("timer_resume");
    setTimer(info);
    setDisplaySeconds(info.elapsed_seconds);
    await saveTimerState(info);
    return info;
  }, []);

  const stop = useCallback(async () => {
    const result = await invoke<StopTimerResult>("timer_stop");

    // Persist the time entry to SQLite
    await createTimeEntry({
      client_uuid: result.client_uuid,
      assignment_id: result.assignment_id,
      role_id: result.role_id,
      duration_minutes: result.duration_minutes,
      date: result.date,
      notes: null,
    });

    // Add to sync queue for API upload
    await addToSyncQueue({
      method: "POST",
      endpoint: "/api/time-entries",
      payload: JSON.stringify({
        client_uuid: result.client_uuid,
        assignment_id: result.assignment_id,
        role_id: result.role_id,
        duration_minutes: result.duration_minutes,
        date: result.date,
      }),
      client_uuid: result.client_uuid,
    });

    // Clear persisted timer state
    await clearTimerState();

    setTimer(null);
    setDisplaySeconds(0);
    return result;
  }, []);

  return {
    timer,
    displaySeconds,
    start,
    pause,
    resume,
    stop,
    refresh: fetchStatus,
  };
}
