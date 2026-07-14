import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Alert } from "@/types/api.types";

interface UiState {
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  alertSoundEnabled: boolean;
  demoMode: boolean;
  liveAlerts: Alert[];
  unreadAlertCount: number;
  toggleSidebar: () => void;
  setMobileSidebar: (open: boolean) => void;
  toggleDemoMode: () => void;
  toggleAlertSound: () => void;
  pushLiveAlert: (alert: Partial<Alert>) => void;
  clearUnread: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      alertSoundEnabled: true,
      demoMode: false,
      liveAlerts: [],
      unreadAlertCount: 0,
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setMobileSidebar: (open) => set({ mobileSidebarOpen: open }),
      toggleDemoMode: () => set({ demoMode: !get().demoMode }),
      toggleAlertSound: () => set({ alertSoundEnabled: !get().alertSoundEnabled }),
      pushLiveAlert: (alert) =>
        set((s) => ({
          liveAlerts: [alert as Alert, ...s.liveAlerts].slice(0, 50),
          unreadAlertCount: s.unreadAlertCount + 1,
        })),
      clearUnread: () => set({ unreadAlertCount: 0 }),
    }),
    {
      name: "campus-ui",
      partialize: (s) => ({
        alertSoundEnabled: s.alertSoundEnabled,
        demoMode: s.demoMode,
      }),
    }
  )
);
