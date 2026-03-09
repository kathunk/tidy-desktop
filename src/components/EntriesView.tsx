import { useState } from "react";
import { TimeEntry } from "../lib/types";
import { formatMinutes } from "../lib/format";

interface Props {
  entries: TimeEntry[];
  onUpdate: (entry: TimeEntry) => void;
  onDelete: (clientUuid: string) => void;
}

export function EntriesView({ entries, onUpdate, onDelete }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    duration_minutes: 0,
    date: "",
    notes: "",
  });

  const startEdit = (entry: TimeEntry) => {
    setEditingId(entry.client_uuid);
    setEditForm({
      duration_minutes: entry.duration_minutes,
      date: entry.date,
      notes: entry.notes ?? "",
    });
  };

  const saveEdit = (entry: TimeEntry) => {
    onUpdate({
      ...entry,
      duration_minutes: editForm.duration_minutes,
      date: editForm.date,
      notes: editForm.notes || null,
    });
    setEditingId(null);
  };

  if (entries.length === 0) {
    return (
      <div className="entries-empty">
        <p>No time entries yet.</p>
      </div>
    );
  }

  // Group by date
  const grouped = entries.reduce(
    (acc, entry) => {
      const date = entry.date;
      if (!acc[date]) acc[date] = [];
      acc[date].push(entry);
      return acc;
    },
    {} as Record<string, TimeEntry[]>
  );

  const sortedDates = Object.keys(grouped).sort(
    (a, b) => new Date(b).getTime() - new Date(a).getTime()
  );

  return (
    <div className="entries-list">
      {sortedDates.map((date) => (
        <div key={date} className="entries-group">
          <div className="entries-date">{date}</div>
          {grouped[date].map((entry) => (
            <div key={entry.client_uuid} className="entry-item">
              {editingId === entry.client_uuid ? (
                <div className="entry-edit">
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={editForm.duration_minutes}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        duration_minutes: Number(e.target.value),
                      })
                    }
                    placeholder="Minutes"
                  />
                  <input
                    type="date"
                    value={editForm.date}
                    onChange={(e) =>
                      setEditForm({ ...editForm, date: e.target.value })
                    }
                  />
                  <input
                    type="text"
                    value={editForm.notes}
                    onChange={(e) =>
                      setEditForm({ ...editForm, notes: e.target.value })
                    }
                    placeholder="Notes"
                  />
                  <div className="entry-edit-actions">
                    <button
                      className="btn btn-small btn-primary"
                      onClick={() => saveEdit(entry)}
                    >
                      Save
                    </button>
                    <button
                      className="btn btn-small"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="entry-info">
                    <span className="entry-duration">
                      {formatMinutes(entry.duration_minutes)}
                    </span>
                    {entry.notes && (
                      <span className="entry-notes">{entry.notes}</span>
                    )}
                    {!entry.synced && (
                      <span className="sync-badge">pending</span>
                    )}
                  </div>
                  <div className="entry-actions">
                    <button
                      className="btn btn-small"
                      onClick={() => startEdit(entry)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-small btn-danger"
                      onClick={() => onDelete(entry.client_uuid)}
                    >
                      Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
