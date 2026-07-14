import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/layouts/AppShell";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { LoginPage } from "@/pages/auth/LoginPage";
import { DashboardPage } from "@/pages/dashboard/DashboardPage";
import { AttendancePage } from "@/pages/attendance/AttendancePage";
import { VisitorsPage } from "@/pages/visitors/VisitorsPage";
import { CamerasPage } from "@/pages/cameras/CamerasPage";
import { AlertsPage } from "@/pages/alerts/AlertsPage";
import { IncidentsPage } from "@/pages/incidents/IncidentsPage";
import { CrowdPage } from "@/pages/crowd/CrowdPage";
import { FireSmokePage } from "@/pages/fire/FireSmokePage";
import { AnalyticsPage } from "@/pages/analytics/AnalyticsPage";
import { UsersPage } from "@/pages/users/UsersPage";
import { SettingsPage } from "@/pages/settings/SettingsPage";
import { ApprovalsPage } from "@/pages/approvals/ApprovalsPage";
import { RoomBookingPage } from "@/pages/rooms/RoomBookingPage";
import { RoomsPage } from "@/pages/rooms/RoomsPage";
import { MeetingsPage } from "@/pages/meetings/MeetingsPage";
import { LibraryPage } from "@/pages/library/LibraryPage";
import { MonitoringPage } from "@/pages/monitoring/MonitoringPage";
import { FaceReviewPage } from "@/pages/face/FaceReviewPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="attendance" element={<ProtectedRoute roles={["admin", "faculty"]}><AttendancePage /></ProtectedRoute>} />
        <Route path="visitors" element={<ProtectedRoute roles={["admin", "security"]}><VisitorsPage /></ProtectedRoute>} />
        <Route path="approvals" element={<ProtectedRoute roles={["admin", "security"]}><ApprovalsPage /></ProtectedRoute>} />
        <Route path="rooms" element={<ProtectedRoute roles={["admin", "security", "faculty"]}><RoomsPage /></ProtectedRoute>} />
        <Route path="rooms/:id/book" element={<ProtectedRoute roles={["admin", "security", "faculty"]}><RoomBookingPage /></ProtectedRoute>} />
        <Route path="meetings" element={<ProtectedRoute roles={["admin", "faculty"]}><MeetingsPage /></ProtectedRoute>} />
        <Route path="library" element={<ProtectedRoute roles={["admin", "faculty"]}><LibraryPage /></ProtectedRoute>} />
        <Route path="cameras" element={<ProtectedRoute roles={["admin", "security"]}><CamerasPage /></ProtectedRoute>} />
        <Route path="monitoring" element={<ProtectedRoute roles={["admin", "security"]}><MonitoringPage /></ProtectedRoute>} />
        <Route path="face-review" element={<ProtectedRoute roles={["admin"]}><FaceReviewPage /></ProtectedRoute>} />
        <Route path="alerts" element={<ProtectedRoute roles={["admin", "security"]}><AlertsPage /></ProtectedRoute>} />
        <Route path="incidents" element={<ProtectedRoute roles={["admin", "security"]}><IncidentsPage /></ProtectedRoute>} />
        <Route path="crowd" element={<ProtectedRoute roles={["admin", "security"]}><CrowdPage /></ProtectedRoute>} />
        <Route path="fire" element={<ProtectedRoute roles={["admin", "security"]}><FireSmokePage /></ProtectedRoute>} />
        <Route path="analytics" element={<ProtectedRoute roles={["admin"]}><AnalyticsPage /></ProtectedRoute>} />
        <Route path="users" element={<ProtectedRoute roles={["admin"]}><UsersPage /></ProtectedRoute>} />
        <Route path="settings" element={<ProtectedRoute roles={["admin"]}><SettingsPage /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
