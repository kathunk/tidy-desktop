import { useState, useEffect, useRef, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";

export type IdleAction = "keep" | "discard" | "subtract";

interface IdlePrompt {
  idleSeconds: number;
  onAction: (action: IdleAction) => void;
}

export function useIdleDetection(
  enabled: boolean,
  thresholdMinutes: number,
  timerRunning: boolean
) {
  const [idlePrompt, setIdlePrompt] = useState<IdlePrompt | null>(null);
  const lastActiveRef = useRef(true);
  const idleStartRef = useRef<number | null>(null);

  const checkIdle = useCallback(async () => {
    if (!enabled || !timerRunning) return;

    try {
      const idleSeconds = await invoke<number>("get_idle_seconds");
      const thresholdSeconds = thresholdMinutes * 60;

      if (idleSeconds >= thresholdSeconds && lastActiveRef.current) {
        // Just went idle
        lastActiveRef.current = false;
        idleStartRef.current = idleSeconds;
      } else if (idleSeconds < thresholdSeconds && !lastActiveRef.current) {
        // Came back from idle — show prompt
        lastActiveRef.current = true;
        const totalIdleSeconds = idleStartRef.current ?? idleSeconds;
        idleStartRef.current = null;

        setIdlePrompt({
          idleSeconds: totalIdleSeconds,
          onAction: (_action: IdleAction) => {
            setIdlePrompt(null);
          },
        });
      }
    } catch {
      // Idle detection unavailable
    }
  }, [enabled, thresholdMinutes, timerRunning]);

  useEffect(() => {
    if (!enabled || !timerRunning) return;

    const interval = setInterval(checkIdle, 10000); // Check every 10 seconds
    return () => clearInterval(interval);
  }, [enabled, timerRunning, checkIdle]);

  const dismissPrompt = useCallback(() => {
    setIdlePrompt(null);
  }, []);

  return { idlePrompt, dismissPrompt };
}
