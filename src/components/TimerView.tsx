import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTimer } from "../hooks/useTimer";
import { useIdleDetection } from "../hooks/useIdleDetection";
import { IdlePrompt } from "./IdlePrompt";
import { Assignment } from "../lib/types";
import { formatDuration } from "../lib/format";

interface Props {
  assignments: Assignment[];
  onTimerStopped: () => void;
  idleEnabled: boolean;
  idleThreshold: number;
}

export function TimerView({
  assignments,
  onTimerStopped,
  idleEnabled,
  idleThreshold,
}: Props) {
  const { timer, displaySeconds, start, pause, resume, stop } = useTimer();
  const [selectedAssignment, setSelectedAssignment] = useState<number | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const { idlePrompt } = useIdleDetection(
    idleEnabled,
    idleThreshold,
    timer?.status === "running"
  );

  const handleStart = async () => {
    if (!selectedAssignment) return;
    const assignment = assignments.find((a) => a.id === selectedAssignment);
    if (!assignment) return;

    try {
      setError(null);
      await start(
        assignment.id,
        assignment.role_id,
        `${assignment.client_name} — ${assignment.engagement_name}`,
        assignment.role_name
      );
    } catch (e) {
      setError(String(e));
    }
  };

  const handleStop = async () => {
    try {
      setError(null);
      await stop();
      onTimerStopped();
    } catch (e) {
      setError(String(e));
    }
  };

  const handlePauseResume = async () => {
    try {
      setError(null);
      if (timer?.status === "running") {
        await pause();
      } else {
        await resume();
      }
    } catch (e) {
      setError(String(e));
    }
  };

  const handleIdleAction = async (action: "keep" | "discard" | "subtract") => {
    if (idlePrompt) {
      if (action === "subtract" || action === "discard") {
        try {
          await invoke("timer_subtract", {
            seconds: idlePrompt.idleSeconds,
          });
          // Refresh timer display
          await pause().catch(() => {});
          await resume().catch(() => {});
        } catch {
          // Best effort
        }
      }
      idlePrompt.onAction(action);
    }
  };

  if (timer) {
    return (
      <div className="timer-active">
        {idlePrompt && (
          <IdlePrompt
            idleSeconds={idlePrompt.idleSeconds}
            onAction={handleIdleAction}
          />
        )}
        <div className="timer-label">
          <span className="timer-assignment">{timer.assignment_label}</span>
          {timer.role_label && (
            <span className="timer-role">{timer.role_label}</span>
          )}
        </div>
        <div className="timer-display">{formatDuration(displaySeconds)}</div>
        <div className="timer-status">
          {timer.status === "paused" && (
            <span className="status-badge paused">Paused</span>
          )}
        </div>
        <div className="timer-controls">
          <button className="btn btn-secondary" onClick={handlePauseResume}>
            {timer.status === "running" ? "Pause" : "Resume"}
          </button>
          <button className="btn btn-danger" onClick={handleStop}>
            Stop
          </button>
        </div>
        {error && <div className="error">{error}</div>}
      </div>
    );
  }

  return (
    <div className="timer-idle">
      <div className="assignment-select">
        <select
          value={selectedAssignment ?? ""}
          onChange={(e) =>
            setSelectedAssignment(e.target.value ? Number(e.target.value) : null)
          }
        >
          <option value="">Select assignment...</option>
          {assignments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.client_name} — {a.engagement_name}
              {a.role_name ? ` (${a.role_name})` : ""}
            </option>
          ))}
        </select>
      </div>
      <button
        className="btn btn-primary btn-start"
        onClick={handleStart}
        disabled={!selectedAssignment}
      >
        Start Timer
      </button>
      {error && <div className="error">{error}</div>}
    </div>
  );
}
