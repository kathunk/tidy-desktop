import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { TimerView } from "./components/TimerView";
import { EntriesView } from "./components/EntriesView";
import { ManualEntry } from "./components/ManualEntry";
import { SettingsView } from "./components/SettingsView";
import { LoginView } from "./components/LoginView";
import { Assignment, TimeEntry, View } from "./lib/types";
import {
  getTimeEntries,
  updateTimeEntry,
  deleteTimeEntry,
  addToSyncQueue,
  cacheAssignments,
  getCachedAssignments,
  getSetting,
  setSetting,
} from "./lib/db";
import { startPeriodicSync, stopPeriodicSync, replaySync } from "./lib/sync";
import {
  startNotificationPolling,
  stopNotificationPolling,
} from "./lib/notifications";
import "./App.css";

function App() {
  const [view, setView] = useState<View>("timer");
  const [authenticated, setAuthenticated] = useState(false);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [idleEnabled, setIdleEnabled] = useState(false);
  const [idleThreshold, setIdleThreshold] = useState(5);
  const [loading, setLoading] = useState(true);
  const syncStarted = useRef(false);

  const loadEntries = useCallback(async () => {
    try {
      const dbEntries = await getTimeEntries(50);
      setEntries(dbEntries);
    } catch {
      // DB not ready yet
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const idle = await getSetting("idle_enabled");
      const threshold = await getSetting("idle_threshold");
      if (idle !== null) setIdleEnabled(idle === "true");
      if (threshold !== null) setIdleThreshold(parseInt(threshold, 10));
    } catch {
      // defaults
    }
  }, []);

  const loadAssignments = useCallback(async () => {
    try {
      // Try API first
      const apiData = await invoke<Assignment[]>("fetch_assignments");
      setAssignments(apiData);
      // Cache for offline use
      await cacheAssignments(apiData);
    } catch {
      // Fall back to cached assignments
      try {
        const cached = await getCachedAssignments();
        setAssignments(cached);
      } catch {
        // No cached data either
      }
    }
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      // Check if we have a saved token
      const savedToken = await getSetting("auth_token");
      const savedUrl = await getSetting("api_base_url");
      if (savedToken) {
        await invoke("auth_login", {
          args: { token: savedToken, base_url: savedUrl },
        });
        setAuthenticated(true);
        return true;
      }
      const isAuthed = await invoke<boolean>("auth_status");
      setAuthenticated(isAuthed);
      return isAuthed;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    (async () => {
      const authed = await checkAuth();
      if (authed) {
        await Promise.all([loadAssignments(), loadEntries(), loadSettings()]);
        // Start periodic sync
        if (!syncStarted.current) {
          syncStarted.current = true;
          startPeriodicSync();
          startNotificationPolling();
        }
      }
      setLoading(false);
    })();
    return () => {
      stopPeriodicSync();
      stopNotificationPolling();
    };
  }, [checkAuth, loadAssignments, loadEntries, loadSettings]);

  const handleLoggedIn = async (token: string, baseUrl: string) => {
    setAuthenticated(true);
    setView("timer");
    // Persist auth
    await setSetting("auth_token", token);
    if (baseUrl) await setSetting("api_base_url", baseUrl);
    await Promise.all([loadAssignments(), loadEntries(), loadSettings()]);
    if (!syncStarted.current) {
      syncStarted.current = true;
      startPeriodicSync();
      startNotificationPolling();
    }
  };

  const handleTimerStopped = async () => {
    // Reload entries from DB (the useTimer hook already persisted the entry)
    await loadEntries();
    // Trigger immediate sync attempt
    replaySync().catch(() => {});
  };

  const handleUpdateEntry = async (entry: TimeEntry) => {
    await updateTimeEntry(entry.client_uuid, {
      duration_minutes: entry.duration_minutes,
      date: entry.date,
      notes: entry.notes,
    });

    // Queue sync if entry was previously synced
    if (entry.server_id) {
      await addToSyncQueue({
        method: "PATCH",
        endpoint: `/api/time-entries/${entry.server_id}`,
        payload: JSON.stringify({
          duration_minutes: entry.duration_minutes,
          date: entry.date,
          notes: entry.notes,
        }),
        client_uuid: entry.client_uuid,
      });
    }

    await loadEntries();
  };

  const handleDeleteEntry = async (clientUuid: string) => {
    const entry = entries.find((e) => e.client_uuid === clientUuid);

    // Queue delete sync if entry was synced to server
    if (entry?.server_id) {
      await addToSyncQueue({
        method: "DELETE",
        endpoint: `/api/time-entries/${entry.server_id}`,
        client_uuid: clientUuid,
      });
    }

    await deleteTimeEntry(clientUuid);
    await loadEntries();
  };

  const handleSaveSettings = async (settings: {
    idleEnabled: boolean;
    idleThreshold: number;
  }) => {
    setIdleEnabled(settings.idleEnabled);
    setIdleThreshold(settings.idleThreshold);
    await setSetting("idle_enabled", String(settings.idleEnabled));
    await setSetting("idle_threshold", String(settings.idleThreshold));
  };

  const handleLogout = async () => {
    setAuthenticated(false);
    setAssignments([]);
    setEntries([]);
    setView("timer");
    await setSetting("auth_token", "");
  };

  if (loading) {
    return (
      <div className="app">
        <div className="loading">Loading...</div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="app">
        <LoginView onLoggedIn={handleLoggedIn} />
      </div>
    );
  }

  return (
    <div className="app">
      <nav className="nav">
        <button
          className={`nav-btn ${view === "timer" ? "active" : ""}`}
          onClick={() => setView("timer")}
        >
          Timer
        </button>
        <button
          className={`nav-btn ${view === "entries" ? "active" : ""}`}
          onClick={() => setView("entries")}
        >
          Entries
        </button>
        <button
          className={`nav-btn ${view === "settings" ? "active" : ""}`}
          onClick={() => setView("settings")}
        >
          Settings
        </button>
      </nav>

      <div className="content">
        {view === "timer" && (
          <TimerView
            assignments={assignments}
            onTimerStopped={handleTimerStopped}
            idleEnabled={idleEnabled}
            idleThreshold={idleThreshold}
          />
        )}
        {view === "entries" && (
          <div>
            <ManualEntry
              assignments={assignments}
              onCreated={loadEntries}
            />
            <EntriesView
              entries={entries}
              onUpdate={handleUpdateEntry}
              onDelete={handleDeleteEntry}
            />
          </div>
        )}
        {view === "settings" && (
          <SettingsView
            idleEnabled={idleEnabled}
            idleThreshold={idleThreshold}
            onSave={handleSaveSettings}
            onLogout={handleLogout}
          />
        )}
      </div>
    </div>
  );
}

export default App;
