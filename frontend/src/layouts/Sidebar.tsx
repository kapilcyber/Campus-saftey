import { Link, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  Camera,
  CheckSquare,
  ChevronLeft,
  Flame,
  LayoutDashboard,
  Monitor,
  ScanFace,
  Settings,
  Shield,
  UserCheck,
  Users,
  UsersRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useUiStore } from "@/stores/uiStore";
import type { UserRole } from "@/types/api.types";

const navItems: { to: string; label: string; icon: React.ElementType; roles: UserRole[] }[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "security", "faculty"] },
  { to: "/attendance", label: "Attendance", icon: UserCheck, roles: ["admin", "faculty"] },
  { to: "/library", label: "Library", icon: BookOpen, roles: ["admin", "faculty"] },
  { to: "/visitors", label: "Visitors", icon: Users, roles: ["admin", "security"] },
  { to: "/approvals", label: "Approvals", icon: CheckSquare, roles: ["admin", "security"] },
  { to: "/rooms", label: "Rooms", icon: Building2, roles: ["admin", "security", "faculty"] },
  { to: "/meetings", label: "Meetings", icon: Calendar, roles: ["admin", "faculty"] },
  { to: "/cameras", label: "Cameras", icon: Camera, roles: ["admin", "security"] },
  { to: "/monitoring", label: "Monitoring", icon: Monitor, roles: ["admin", "security"] },
  { to: "/face-review", label: "Face Review", icon: ScanFace, roles: ["admin"] },
  { to: "/alerts", label: "Alerts", icon: AlertTriangle, roles: ["admin", "security"] },
  { to: "/incidents", label: "Incidents", icon: Shield, roles: ["admin", "security"] },
  { to: "/crowd", label: "Crowd", icon: UsersRound, roles: ["admin", "security"] },
  { to: "/fire", label: "Fire & Smoke", icon: Flame, roles: ["admin", "security"] },
  { to: "/analytics", label: "Analytics", icon: BarChart3, roles: ["admin"] },
  { to: "/users", label: "Users", icon: Users, roles: ["admin"] },
  { to: "/settings", label: "Settings", icon: Settings, roles: ["admin"] },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);

  const items = navItems
    .filter((n) => user && n.roles.includes(user.role))
    .map((n) => ({
      ...n,
      label: n.to === "/approvals" && user?.role === "security" ? "Visitor Approvals" : n.label,
    }));

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-border/50 bg-card/40 backdrop-blur-xl transition-all",
        collapsed ? "w-[72px]" : "w-60"
      )}
    >
      <div className="flex h-16 items-center gap-2 border-b border-border/50 px-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold">
          CS
        </div>
        {!collapsed && <span className="font-semibold">Campus Safety</span>}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {items.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || (to !== "/" && pathname.startsWith(to));
          return (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>
      <button
        type="button"
        onClick={toggleSidebar}
        className="m-3 flex items-center justify-center rounded-lg border border-border/50 p-2 text-muted-foreground hover:bg-accent"
      >
        <ChevronLeft className={cn("h-4 w-4 transition-transform", collapsed && "rotate-180")} />
      </button>
    </aside>
  );
}
