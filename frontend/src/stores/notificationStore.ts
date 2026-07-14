import { create } from "zustand";
import type { Notification } from "@/types/api.types";

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  pushNotification: (n: Partial<Notification>) => void;
  clearUnread: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  pushNotification: (n) =>
    set((s) => ({
      notifications: [n as Notification, ...s.notifications].slice(0, 50),
      unreadCount: s.unreadCount + 1,
    })),
  clearUnread: () => set({ unreadCount: 0 }),
}));
