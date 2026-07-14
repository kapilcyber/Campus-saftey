import { Outlet } from "react-router-dom";
import { motion } from "framer-motion";
import { Sidebar } from "@/layouts/Sidebar";
import { Navbar } from "@/layouts/Navbar";
import { useAlertsSocket } from "@/hooks/useAlertsSocket";
import { useNotificationsSocket } from "@/hooks/useNotificationsSocket";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useUiStore } from "@/stores/uiStore";
import { cn } from "@/lib/utils";

export function AppShell() {
  useAlertsSocket();
  useNotificationsSocket();
  const isMobile = useMediaQuery("(max-width: 768px)");
  const mobileOpen = useUiStore((s) => s.mobileSidebarOpen);
  const setMobileSidebar = useUiStore((s) => s.setMobileSidebar);

  return (
    <div className="flex h-screen overflow-hidden">
      {!isMobile && <Sidebar />}
      {isMobile && mobileOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileSidebar(false)} />
          <div className="relative z-10 h-full">
            <Sidebar onNavigate={() => setMobileSidebar(false)} />
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar />
        <main className="relative z-0 flex-1 overflow-y-auto p-6">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className={cn("mx-auto max-w-[1600px]")}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
