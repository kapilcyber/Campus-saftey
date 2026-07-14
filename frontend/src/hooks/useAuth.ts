import { useAuthStore } from "@/stores/authStore";
import type { UserRole } from "@/types/api.types";

export function useAuth() {
  const { token, user, login, logout, hydrateUser } = useAuthStore();
  const isAuthenticated = !!token && !!user;
  const hasRole = (...roles: UserRole[]) => !!user && roles.includes(user.role);
  return { token, user, login, logout, hydrateUser, isAuthenticated, hasRole };
}
