import { useEffect, useState } from "react";
import { connectCamera } from "@/lib/realtime";

export function useCameraStream(externalId: string | undefined, enabled = true) {
  const [frame, setFrame] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!externalId || !enabled) {
      setFrame(null);
      setConnected(false);
      return;
    }
    setConnected(true);
    return connectCamera(externalId, (b64) => {
      setFrame(`data:image/jpeg;base64,${b64}`);
    });
  }, [externalId, enabled]);

  return { frame, connected };
}
