import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@/types/api.types";
import * as authApi from "@/api/auth.api";

interface AuthState {
  token: string | null;
  user: User | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  hydrateUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      login: async (username, password) => {
        const { access_token } = await authApi.login(username, password);
        set({ token: access_token, user: null });
        const user = await authApi.me();
        set({ user });
      },
      logout: () => set({ token: null, user: null }),
      hydrateUser: async () => {
        if (!get().token) return;
        try {
          const user = await authApi.me();
          set({ user });
        } catch {
          set({ token: null, user: null });
        }
      },
    }),
    { name: "campus-auth", partialize: (s) => ({ token: s.token }) }
  )
);
