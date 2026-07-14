import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Camera,
  UserCheck,
  Users,
  AlertTriangle,
  BookOpen,
  Flame,
  ScanFace,
  ShieldAlert,
  Calendar,
} from "lucide-react";
import { KpiStat } from "@/components/dashboard/KpiStat";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { AttendanceTrendChart, CrowdBarChart } from "@/components/charts/ChartWidgets";
import { CameraGrid } from "@/components/camera/CameraGrid";
import { AlertFeed } from "@/components/alerts/AlertFeed";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { listAlerts, listIncidents } from "@/api/alerts.api";
import { listCameras } from "@/api/cameras.api";
import { crowdAnalytics, attendanceTrend } from "@/api/analytics.api";
import { attendanceKpis, visitorKpis, roomKpis, cameraKpis, securityKpis } from "@/api/dashboard.api";
import { libraryOccupancy } from "@/api/library.api";
import { useAuth } from "@/hooks/useAuth";
import { useUiStore } from "@/stores/uiStore";
import { mockAlerts, mockCameras, mockCrowd, mockIncidents, withDemoFallback } from "@/mocks/mockData";
import { GlassCard } from "@/components/glass/GlassCard";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

export function DashboardPage() {
  const demoMode = useUiStore((s) => s.demoMode);
  const liveAlerts = useUiStore((s) => s.liveAlerts);
  const { hasRole } = useAuth();

  const isAdmin = hasRole("admin");
  const isSecurity = hasRole("security");
  const isFaculty = hasRole("faculty");

  const showAcademic = isAdmin || isFaculty;
  const showSecurity = isAdmin || isSecurity;
  const showRooms = isAdmin || isSecurity || isFaculty;

  const attKpis = useQuery({ queryKey: ["dash-att"], queryFn: attendanceKpis, enabled: showAcademic });
  const visKpis = useQuery({ queryKey: ["dash-vis"], queryFn: visitorKpis, enabled: showSecurity });
  const roomK = useQuery({ queryKey: ["dash-room"], queryFn: roomKpis, enabled: showRooms });
  const camK = useQuery({ queryKey: ["dash-cam"], queryFn: cameraKpis, enabled: showSecurity });
  const secK = useQuery({ queryKey: ["dash-sec"], queryFn: securityKpis, enabled: showSecurity });
  const libOcc = useQuery({ queryKey: ["dash-lib"], queryFn: libraryOccupancy, enabled: showAcademic });
  const alerts = useQuery({ queryKey: ["alerts"], queryFn: () => listAlerts("open"), enabled: showSecurity });
  const cameras = useQuery({ queryKey: ["cameras"], queryFn: listCameras, enabled: showSecurity });
  const incidents = useQuery({ queryKey: ["incidents"], queryFn: () => listIncidents(), enabled: showSecurity });
  const crowd = useQuery({ queryKey: ["crowd"], queryFn: crowdAnalytics, enabled: showSecurity });
  const trend = useQuery({ queryKey: ["att-trend"], queryFn: () => attendanceTrend(7), enabled: showAcademic });

  const alertData = withDemoFallback(alerts.data ?? [], mockAlerts, demoMode);
  const cameraData = withDemoFallback(cameras.data ?? [], mockCameras, demoMode);
  const incidentData = withDemoFallback(incidents.data ?? [], mockIncidents, demoMode);
  const crowdData = withDemoFallback(crowd.data ?? [], mockCrowd, demoMode);

  const trendData = (trend.data ?? []).map((d) => ({
    day: d.date.slice(5),
    present: d.present,
    absent: Math.max(0, (attKpis.data?.absent ?? 0)),
  }));

  const mergedAlerts = [...liveAlerts, ...alertData].slice(0, 10);
  const unknownFaces = alertData.filter((a) => a.alert_type === "unknown_face");
  const restricted = alertData.filter((a) => a.alert_type === "restricted_zone");
  const fireAlerts = alertData.filter((a) => ["fire", "smoke"].includes(a.alert_type));

  const primaryLoading =
    (showAcademic && attKpis.isLoading) ||
    (showSecurity && visKpis.isLoading && secK.isLoading);
  if (primaryLoading && !demoMode) return <LoadingSkeleton rows={8} />;

  const heroStats = [
    ...(showAcademic
      ? [{ label: "Present", value: attKpis.data?.present ?? 0, sub: "students today" }]
      : []),
    ...(showSecurity
      ? [{ label: "Visitors", value: visKpis.data?.inside_campus ?? 0, sub: "on campus" }]
      : []),
    ...(showSecurity
      ? [{ label: "Alerts", value: secK.data?.active_alerts ?? 0, sub: "open" }]
      : []),
    ...(showAcademic
      ? [{ label: "Library", value: libOcc.data?.current_count ?? 0, sub: "occupancy" }]
      : []),
    ...(showRooms && !showAcademic && !showSecurity
      ? [{ label: "Rooms", value: roomK.data?.available ?? 0, sub: "available" }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        stats={heroStats.length ? heroStats : [{ label: "Dashboard", value: 0, sub: "overview" }]}
        alertCount={showSecurity ? (secK.data?.active_alerts ?? 0) : 0}
        cameraOnline={showSecurity ? (camK.data?.active ?? 0) : 0}
        cameraTotal={showSecurity ? (camK.data?.total ?? 0) : 0}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        {showAcademic && (
          <DashboardSection
            title="Attendance & Library"
            description="Student presence and library visits"
            icon={UserCheck}
            accent="emerald"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <KpiStat label="Students Present" value={attKpis.data?.present ?? 0} icon={UserCheck} highlight />
              <KpiStat label="Students Absent" value={attKpis.data?.absent ?? 0} icon={UserCheck} />
              <KpiStat label="Late Arrivals" value={attKpis.data?.late ?? 0} icon={UserCheck} />
              <KpiStat
                label="Library Occupancy"
                value={libOcc.data?.current_count ?? 0}
                icon={BookOpen}
                trend={libOcc.data?.max_occupancy ? `max ${libOcc.data.max_occupancy}` : undefined}
              />
            </div>
          </DashboardSection>
        )}

        {showSecurity && (
          <DashboardSection
            title="Visitor Management"
            description="Check-ins, approvals, and campus access"
            icon={Users}
            accent="blue"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <KpiStat label="Active Visitors" value={visKpis.data?.active ?? 0} icon={Users} highlight />
              <KpiStat label="Pending Approvals" value={visKpis.data?.pending_approvals ?? 0} icon={Users} />
              <KpiStat label="Inside Campus" value={visKpis.data?.inside_campus ?? 0} icon={Users} />
            </div>
          </DashboardSection>
        )}

        {showRooms && (
          <DashboardSection
            title="Rooms & Meetings"
            description="Space availability and scheduled sessions"
            icon={Building2}
            accent="violet"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <KpiStat label="Rooms Available" value={roomK.data?.available ?? 0} icon={Building2} highlight />
              <KpiStat label="Rooms Occupied" value={roomK.data?.occupied ?? 0} icon={Building2} />
              <KpiStat label="Ongoing Meetings" value={roomK.data?.ongoing_meetings ?? 0} icon={Calendar} />
              <KpiStat label="Upcoming Meetings" value={roomK.data?.upcoming_meetings ?? 0} icon={Calendar} />
            </div>
          </DashboardSection>
        )}

        {showSecurity && (
          <DashboardSection
            title="Cameras & Security"
            description="Surveillance health and threat indicators"
            icon={Camera}
            accent="amber"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <KpiStat label="Active Cameras" value={camK.data?.active ?? 0} icon={Camera} highlight />
              <KpiStat label="Offline Cameras" value={camK.data?.offline ?? 0} icon={Camera} />
              <KpiStat label="Degraded Feeds" value={camK.data?.degraded ?? 0} icon={Camera} />
              <KpiStat label="Unknown Faces" value={secK.data?.unknown_faces ?? 0} icon={ScanFace} />
            </div>
          </DashboardSection>
        )}
      </div>

      {(showAcademic || showSecurity) && (
        <div className={`grid gap-4 ${showAcademic && showSecurity ? "lg:grid-cols-2" : ""}`}>
          {showAcademic && (
            <AttendanceTrendChart data={trendData.length ? trendData : [{ day: "—", present: 0, absent: 0 }]} />
          )}
          {showSecurity && (
            <CrowdBarChart data={crowdData.map((z) => ({ zone_name: z.zone_name, current_count: z.current_count, occupancy: z.current_count }))} />
          )}
        </div>
      )}

      {showSecurity && (
        <>
          <div className="grid gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7">
              <GlassCard className="flex h-full min-h-[320px] flex-col">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">Live Camera Grid</h3>
                    <p className="text-xs text-muted-foreground">Real-time feeds from campus cameras</p>
                  </div>
                  <Badge variant="low">{camK.data?.active ?? 0} online</Badge>
                </div>
                <div className="flex-1">
                  <CameraGrid cameras={cameraData} limit={4} />
                </div>
              </GlassCard>
            </div>

            <div className="lg:col-span-5">
              <AlertFeed alerts={mergedAlerts as typeof alertData} title="Live Alert Feed" />
            </div>
          </div>

          <DashboardSection title="Security Overview" description="Active threat categories" icon={ShieldAlert} accent="rose">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <KpiStat label="Open Alerts" value={secK.data?.active_alerts ?? 0} icon={AlertTriangle} highlight />
              <KpiStat label="Crowd Alerts" value={secK.data?.crowd_alerts ?? 0} icon={Users} />
              <KpiStat label="Fire & Smoke" value={secK.data?.fire_alerts ?? 0} icon={Flame} />
              <KpiStat label="Unknown Faces" value={secK.data?.unknown_faces ?? 0} icon={ScanFace} />
              <KpiStat label="Restricted Zone" value={secK.data?.restricted_violations ?? 0} icon={ShieldAlert} />
            </div>
          </DashboardSection>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <AlertFeed alerts={unknownFaces} title="Unknown Faces" compact />
            <AlertFeed alerts={restricted} title="Restricted Zone" compact />
            <AlertFeed alerts={fireAlerts} title="Fire & Smoke" compact />
            <GlassCard className="flex flex-col">
              <h3 className="mb-1 text-sm font-semibold">Incident Timeline</h3>
              <p className="mb-4 text-xs text-muted-foreground">Recent security incidents</p>
              <div className="flex-1 space-y-2">
                {incidentData.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No incidents recorded</p>
                ) : (
                  incidentData.slice(0, 5).map((inc) => (
                    <div key={inc.id} className="rounded-xl border border-border/50 bg-background/30 px-3 py-2.5">
                      <p className="truncate text-sm font-medium">{inc.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {inc.status} · {formatDistanceToNow(new Date(inc.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </GlassCard>
          </div>
        </>
      )}
    </div>
  );
}
