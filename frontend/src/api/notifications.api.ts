import { api } from "@/lib/axios";
import type { Notification } from "@/types/api.types";

export const listNotifications = (unread_only = false) =>
  api.get<Notification[]>("/notifications", { params: { unread_only } }).then((r) => r.data);

export const markNotificationRead = (id: string) =>
  api.put<Notification>(`/notifications/${id}/read`).then((r) => r.data);

export const markAllNotificationsRead = () =>
  api.put("/notifications/read-all").then((r) => r.data);
