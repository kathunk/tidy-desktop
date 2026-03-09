import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Assignment } from "../lib/types";
import { createTimeEntry, addToSyncQueue } from "../lib/db";

interface Props {
  assignments: Assignment[];
  onCreated: () => void;
}

export function ManualEntry({ assignments, onCreated }: Props) {
  const [assignmentId, setAssignmentId] = useState<number | null>(null);
  const [hours, setHours] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentId || !hours) return;

    try {
      setError(null);
      const durationMinutes = parseFloat(hours) * 60;
      const clientUuid = await invoke<string>("generate_uuid");
      const assignment = assignments.find((a) => a.id === assignmentId);
      if (!assignment) return;

      await createTimeEntry({
        client_uuid: clientUuid,
        assignment_id: assignmentId,
        role_id: assignment.role_id,
        duration_minutes: durationMinutes,
        date,
        notes: notes.trim() || null,
      });

      await addToSyncQueue({
        method: "POST",
        endpoint: "/api/time-entries",
        payload: JSON.stringify({
          client_uuid: clientUuid,
          assignment_id: assignmentId,
          role_id: assignment.role_id,
          duration_minutes: durationMinutes,
          date,
          notes: notes.trim() || null,
        }),
        client_uuid: clientUuid,
      });

      onCreated();
      setHours("");
      setNotes("");
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <form className="manual-entry" onSubmit={handleSubmit}>
      <h3>Manual Entry</h3>
      <select
        value={assignmentId ?? ""}
        onChange={(e) =>
          setAssignmentId(e.target.value ? Number(e.target.value) : null)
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
      <input
        type="number"
        step="0.25"
        min="0.25"
        value={hours}
        onChange={(e) => setHours(e.target.value)}
        placeholder="Hours (e.g. 1.5)"
      />
      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes (optional)"
      />
      <button
        type="submit"
        className="btn btn-primary"
        disabled={!assignmentId || !hours}
      >
        Add Entry
      </button>
      {error && <div className="error">{error}</div>}
    </form>
  );
}
