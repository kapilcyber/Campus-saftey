import { useState } from "react";
import { format } from "date-fns";
import { Download, History, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { EmptyState } from "@/components/feedback/EmptyState";
import { StudentAvatar } from "@/components/attendance/StudentAvatar";
import { AttendanceStatusBadge, MethodBadge, VerificationBadge } from "@/components/attendance/AttendanceBadges";
import { exportAttendance, listSessions, studentHistory } from "@/api/attendance.api";
import { useUiStore } from "@/stores/uiStore";
import { mockAttendance, withDemoFallback } from "@/mocks/mockData";
import type { AttendanceEvent } from "@/types/api.types";

export function AttendancePage() {
  const demoMode = useUiStore((s) => s.demoMode);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [className, setClassName] = useState("");
  const [section, setSection] = useState("");
  const [selected, setSelected] = useState<AttendanceEvent | null>(null);

  const filters = {
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    search: search || undefined,
    department: department || undefined,
    class_name: className || undefined,
    section: section || undefined,
  };

  const { data, isLoading } = useQuery({
    queryKey: ["attendance", filters],
    queryFn: () => listSessions(filters),
  });
  const rows = withDemoFallback(data ?? [], mockAttendance, demoMode);

  const history = useQuery({
    queryKey: ["attendance-history", selected?.person_id],
    queryFn: () => studentHistory(selected!.person_id),
    enabled: !!selected,
  });

  const handleExport = async () => {
    const blob = await exportAttendance(filters);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "attendance.csv";
    a.click();
  };

  if (isLoading && !demoMode) return <LoadingSkeleton />;

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Student attendance with full profile and verification details"
        actions={
          <Button variant="outline" onClick={handleExport}>
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
        }
      />
      <GlassCard className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input placeholder="Search name, roll, enrollment" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        <select className="h-10 rounded-md border border-input bg-background/50 px-3 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="present">Present</option>
          <option value="late">Late</option>
          <option value="absent">Absent</option>
        </select>
        <Input placeholder="Department" value={department} onChange={(e) => setDepartment(e.target.value)} />
        <Input placeholder="Class" value={className} onChange={(e) => setClassName(e.target.value)} />
        <Input placeholder="Section" value={section} onChange={(e) => setSection(e.target.value)} />
      </GlassCard>
      {rows.length === 0 ? (
        <EmptyState title="No attendance records" />
      ) : (
        <GlassCard className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 text-left text-muted-foreground">
                <th className="p-4">Student</th>
                <th className="p-4">Roll / Enrollment</th>
                <th className="p-4">Class / Dept</th>
                <th className="p-4">Status</th>
                <th className="p-4">Time In</th>
                <th className="p-4">Time Out</th>
                <th className="p-4">Duration</th>
                <th className="p-4">Method</th>
                <th className="p-4">Verification</th>
                <th className="p-4">Location</th>
                <th className="p-4" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border/30 hover:bg-background/20">
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <StudentAvatar name={r.person_name || r.person_id} photoUrl={r.photo_url} />
                      <span className="font-medium">{r.person_name || r.person_id.slice(0, 8)}</span>
                    </div>
                  </td>
                  <td className="p-4 text-muted-foreground">{r.roll_number || "—"} / {r.enrollment_number || "—"}</td>
                  <td className="p-4 text-muted-foreground">{r.class_name || "—"} · {r.department || "—"}</td>
                  <td className="p-4"><AttendanceStatusBadge status={r.status} /></td>
                  <td className="p-4">{r.time_in ? format(new Date(r.time_in), "HH:mm") : format(new Date(r.event_at), "HH:mm")}</td>
                  <td className="p-4">{r.time_out ? format(new Date(r.time_out), "HH:mm") : "—"}</td>
                  <td className="p-4">{r.duration_minutes ? `${r.duration_minutes}m` : "—"}</td>
                  <td className="p-4"><MethodBadge method={r.method} /></td>
                  <td className="p-4"><VerificationBadge status={r.verification_status} /></td>
                  <td className="p-4 text-muted-foreground">{r.location_name || r.zone_name || "—"}</td>
                  <td className="p-4">
                    <Button variant="ghost" size="sm" onClick={() => setSelected(r)}>
                      <History className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
      )}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setSelected(null)}>
          <GlassCard className="h-full w-full max-w-md overflow-y-auto rounded-none p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">Attendance History</h3>
              <Button variant="ghost" size="icon" onClick={() => setSelected(null)}><X className="h-4 w-4" /></Button>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">{selected.person_name || selected.person_id}</p>
            <div className="space-y-2">
              {(history.data ?? []).map((h) => (
                <div key={h.id} className="rounded-lg border border-border/50 p-3 text-sm">
                  <div className="flex justify-between"><AttendanceStatusBadge status={h.status} /><span>{format(new Date(h.event_at), "PPp")}</span></div>
                  <p className="mt-1 text-muted-foreground">{h.location_name || h.zone_name} · {h.method} · conf {h.confidence?.toFixed(2) ?? "—"}</p>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
