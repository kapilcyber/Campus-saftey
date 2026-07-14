import { Bell, LogOut, Menu } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useAuth } from "@/hooks/useAuth";
import { useUiStore } from "@/stores/uiStore";
import { useNotificationStore } from "@/stores/notificationStore";
import { Badge } from "@/components/ui/badge";
import { useNotifications } from "@/hooks/useNotificationsSocket";
import { markAllNotificationsRead } from "@/api/notifications.api";
import { useState } from "react";
import { format } from "date-fns";
import type { Notification } from "@/types/api.types";

function getNotificationPath(n: Notification): string {
  if (n.type === "visitor_approved") {
    return "/approvals?tab=ready";
  }
  if (n.type === "visitor_approval_pending") {
    return "/approvals?tab=pending&filter=visitor";
  }
  if (n.type === "visitor_rejected") {
    return "/approvals?tab=pending&filter=visitor";
  }
  if (n.type === "visitor_checked_in" || n.type === "visitor_checked_out") {
    const highlight = n.entity_id ? `&highlight=${n.entity_id}` : "";
    return `/visitors?tab=active${highlight}`;
  }
  if (n.entity_type === "visitor") {
    return "/visitors?tab=active";
  }
  if (n.entity_type === "camera") {
    return "/cameras";
  }
  return "/approvals?tab=pending";
}

export function Navbar() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const alertUnread = useUiStore((s) => s.unreadAlertCount);
  const clearAlertUnread = useUiStore((s) => s.clearUnread);
  const notifUnread = useNotificationStore((s) => s.unreadCount);
  const clearNotifUnread = useNotificationStore((s) => s.clearUnread);
  const setMobileSidebar = useUiStore((s) => s.setMobileSidebar);
  const [showNotifs, setShowNotifs] = useState(false);
  const notifications = useNotifications();
  const canViewAlerts = hasRole("admin", "security");

  const totalUnread = alertUnread + notifUnread;

  return (
    <header className="relative z-50 flex h-16 items-center gap-4 border-b border-border/50 bg-card/30 px-4 backdrop-blur-xl md:px-6">
      <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileSidebar(true)}>
        <Menu className="h-5 w-5" />
      </Button>
      <div className="ml-auto flex items-center gap-2">
        <div className="relative">
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            onClick={() => {
              setShowNotifs(!showNotifs);
              clearNotifUnread();
              markAllNotificationsRead().catch(() => {});
            }}
          >
            <Bell className="h-5 w-5" />
            {totalUnread > 0 && (
              <Badge variant="critical" className="absolute -right-1 -top-1 h-5 min-w-5 justify-center px-1">
                {totalUnread}
              </Badge>
            )}
          </Button>
          {showNotifs && (
            <div className="absolute right-0 top-12 z-[60] w-80 rounded-xl border border-border/50 bg-card/95 p-2 shadow-2xl backdrop-blur-xl">
              <p className="mb-2 px-2 text-xs font-medium text-muted-foreground">Notifications</p>
              {(notifications.data ?? []).slice(0, 8).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className="w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    setShowNotifs(false);
                    navigate(getNotificationPath(n));
                  }}
                >
                  <p className="font-medium">{n.title}</p>
                  <p className="text-xs text-muted-foreground">{n.body}</p>
                  <p className="text-xs text-muted-foreground">{format(new Date(n.created_at), "PPp")}</p>
                </button>
              ))}
              {canViewAlerts && (
                <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => { clearAlertUnread(); navigate("/alerts"); setShowNotifs(false); }}>
                  View security alerts
                </Button>
              )}
            </div>
          )}
        </div>
        <ThemeToggle />
        <div className="hidden items-center gap-2 rounded-xl border border-border/50 px-3 py-1.5 sm:flex">
          <span className="text-sm font-medium">{user?.username}</span>
          <Badge variant="low">{user?.role}</Badge>
        </div>
        <Button variant="ghost" size="icon" onClick={() => { logout(); navigate("/login"); }}>
          <LogOut className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
}
