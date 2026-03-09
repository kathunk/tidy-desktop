import { formatDuration } from "../lib/format";
import { IdleAction } from "../hooks/useIdleDetection";

interface Props {
  idleSeconds: number;
  onAction: (action: IdleAction) => void;
}

export function IdlePrompt({ idleSeconds, onAction }: Props) {
  return (
    <div className="idle-overlay">
      <div className="idle-prompt">
        <h3>Idle Detected</h3>
        <p>
          You were idle for <strong>{formatDuration(idleSeconds)}</strong>.
        </p>
        <p>What would you like to do with this time?</p>
        <div className="idle-actions">
          <button className="btn btn-primary" onClick={() => onAction("keep")}>
            Keep it
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => onAction("subtract")}
          >
            Subtract
          </button>
          <button
            className="btn btn-danger"
            onClick={() => onAction("discard")}
          >
            Discard
          </button>
        </div>
      </div>
    </div>
  );
}
