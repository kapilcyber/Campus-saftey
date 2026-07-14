export type RealtimeUnsubscribe = () => void;

function wsUrl(path: string): string {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}${path}`;
}

export function connectAlerts(onMessage: (data: unknown) => void): RealtimeUnsubscribe {
  let ws: WebSocket | null = null;
  let retries = 0;
  let closed = false;

  const connect = () => {
    ws = new WebSocket(wsUrl("/api/v1/ws/alerts"));
    ws.onmessage = (ev) => {
      try {
        onMessage(JSON.parse(ev.data));
      } catch {
        /* ignore */
      }
    };
    ws.onclose = () => {
      if (!closed && retries < 8) {
        setTimeout(connect, Math.min(1000 * 2 ** retries, 30000));
        retries++;
      }
    };
    ws.onopen = () => {
      retries = 0;
    };
  };

  connect();
  return () => {
    closed = true;
    ws?.close();
  };
}

export function connectCamera(
  externalId: string,
  onFrame: (frameB64: string, ts?: number) => void
): RealtimeUnsubscribe {
  let ws: WebSocket | null = null;
  let closed = false;

  ws = new WebSocket(wsUrl(`/api/v1/ws/cameras/${externalId}/live`));
  ws.onmessage = (ev) => {
    try {
      const data = JSON.parse(ev.data);
      if (data.frame_b64) onFrame(data.frame_b64, data.timestamp);
    } catch {
      /* ignore */
    }
  };

  return () => {
    closed = true;
    ws?.close();
  };
}

export function connectNotifications(onMessage: (data: unknown) => void): RealtimeUnsubscribe {
  let ws: WebSocket | null = null;
  let retries = 0;
  let closed = false;

  const connect = () => {
    ws = new WebSocket(wsUrl("/api/v1/ws/notifications"));
    ws.onmessage = (ev) => {
      try {
        onMessage(JSON.parse(ev.data));
      } catch {
        /* ignore */
      }
    };
    ws.onclose = () => {
      if (!closed && retries < 8) {
        setTimeout(connect, Math.min(1000 * 2 ** retries, 30000));
        retries++;
      }
    };
    ws.onopen = () => {
      retries = 0;
    };
  };

  connect();
  return () => {
    closed = true;
    ws?.close();
  };
}
