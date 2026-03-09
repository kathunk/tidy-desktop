import { useState } from "react";

interface Props {
  idleEnabled: boolean;
  idleThreshold: number;
  onSave: (settings: { idleEnabled: boolean; idleThreshold: number }) => void;
  onLogout: () => void;
}

export function SettingsView({
  idleEnabled,
  idleThreshold,
  onSave,
  onLogout,
}: Props) {
  const [localIdleEnabled, setLocalIdleEnabled] = useState(idleEnabled);
  const [localIdleThreshold, setLocalIdleThreshold] = useState(idleThreshold);

  const handleSave = () => {
    onSave({
      idleEnabled: localIdleEnabled,
      idleThreshold: localIdleThreshold,
    });
  };

  return (
    <div className="settings-view">
      <h3>Settings</h3>

      <div className="setting-group">
        <label className="setting-toggle">
          <input
            type="checkbox"
            checked={localIdleEnabled}
            onChange={(e) => setLocalIdleEnabled(e.target.checked)}
          />
          <span>Idle detection</span>
        </label>
        {localIdleEnabled && (
          <div className="setting-sub">
            <label>
              Idle threshold (minutes)
              <input
                type="number"
                min="1"
                max="60"
                value={localIdleThreshold}
                onChange={(e) => setLocalIdleThreshold(Number(e.target.value))}
              />
            </label>
          </div>
        )}
      </div>

      <button className="btn btn-primary" onClick={handleSave}>
        Save
      </button>

      <hr />

      <button className="btn btn-danger" onClick={onLogout}>
        Disconnect
      </button>
    </div>
  );
}
