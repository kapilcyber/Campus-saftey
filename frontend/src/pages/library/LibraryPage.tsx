import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { PageHeader } from "@/layouts/PageHeader";
import { GlassCard } from "@/components/glass/GlassCard";
import { KpiCard } from "@/components/kpi/KpiCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { BookOpen, Clock, Users } from "lucide-react";
import { libraryAnalytics, libraryOccupancy, listLibraryVisits } from "@/api/library.api";

export function LibraryPage() {
  const occupancy = useQuery({ queryKey: ["library-occupancy"], queryFn: libraryOccupancy, refetchInterval: 30000 });
  const analytics = useQuery({ queryKey: ["library-analytics"], queryFn: libraryAnalytics });
  const visits = useQuery({ queryKey: ["library-visits"], queryFn: listLibraryVisits });

  if (occupancy.isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader title="Library Attendance" description="Separate library visit tracking — not counted as classroom attendance" />
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard title="Current Occupancy" value={occupancy.data?.current_count ?? 0} icon={Users} index={0} />
        <KpiCard title="Visits Today" value={analytics.data?.total_visits_today ?? 0} icon={BookOpen} index={1} />
        <KpiCard title="Avg Duration" value={analytics.data?.avg_duration_minutes ? `${Math.round(analytics.data.avg_duration_minutes)}m` : "—"} icon={Clock} index={2} />
      </div>
      <GlassCard className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/50 text-left text-muted-foreground">
              <th className="p-4">Student</th><th className="p-4">Roll</th><th className="p-4">Entry</th><th className="p-4">Exit</th><th className="p-4">Duration</th>
            </tr>
          </thead>
          <tbody>
            {(visits.data ?? []).map((v) => (
              <tr key={v.id} className="border-b border-border/30">
                <td className="p-4">{v.student_name || v.student_id.slice(0, 8)}</td>
                <td className="p-4">{v.roll_number || "—"}</td>
                <td className="p-4">{format(new Date(v.entry_time), "PPp")}</td>
                <td className="p-4">{v.exit_time ? format(new Date(v.exit_time), "PPp") : "Inside"}</td>
                <td className="p-4">{v.duration_minutes ? `${v.duration_minutes}m` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GlassCard>
    </div>
  );
}
