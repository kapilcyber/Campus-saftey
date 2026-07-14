import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { connectNotifications } from "@/lib/realtime";
import { listNotifications } from "@/api/notifications.api";
import { useNotificationStore } from "@/stores/notificationStore";

export function useNotificationsSocket() {
  const qc = useQueryClient();
  const push = useNotificationStore((s) => s.pushNotification);

  useEffect(() => {
    return connectNotifications((data) => {
      push(data as Parameters<typeof push>[0]);
      qc.invalidateQueries({ queryKey: ["notifications"] });

      const ntype = (data as { type?: string; entity_type?: string })?.type ?? "";
      const entityType = (data as { entity_type?: string })?.entity_type ?? "";
      const isVisitorEvent =
        entityType === "visitor" ||
        ntype.startsWith("visitor_") ||
        ntype === "visitor_approval_pending";

      if (isVisitorEvent) {
        qc.invalidateQueries({ queryKey: ["visitors-active"] });
        qc.invalidateQueries({ queryKey: ["visitors-all"] });
        qc.invalidateQueries({ queryKey: ["visitors"] });
        qc.invalidateQueries({ queryKey: ["approvals"] });
      }
    });
  }, [push, qc]);
}

export function useNotifications() {
  return useQuery({ queryKey: ["notifications"], queryFn: () => listNotifications(true), refetchInterval: 60000 });
}
