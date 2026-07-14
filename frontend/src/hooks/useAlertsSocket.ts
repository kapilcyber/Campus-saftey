import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { connectAlerts } from "@/lib/realtime";
import { useUiStore } from "@/stores/uiStore";
import type { Alert } from "@/types/api.types";

export function useAlertsSocket(enabled = true) {
  const pushLiveAlert = useUiStore((s) => s.pushLiveAlert);
  const alertSoundEnabled = useUiStore((s) => s.alertSoundEnabled);
  const qc = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    return connectAlerts((data) => {
      const alert = data as Partial<Alert>;
      if (alert.id) {
        pushLiveAlert(alert);
        qc.invalidateQueries({ queryKey: ["alerts"] });
        if (alertSoundEnabled && alert.severity === "critical") {
          try {
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            osc.connect(ctx.destination);
            osc.frequency.value = 880;
            osc.start();
            osc.stop(ctx.currentTime + 0.15);
          } catch {
            /* ignore */
          }
        }
      }
    });
  }, [enabled, pushLiveAlert, alertSoundEnabled, qc]);
}
