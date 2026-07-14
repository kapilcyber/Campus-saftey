import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/layouts/PageHeader";
import { AttendancePieChart, CrowdLineChart } from "@/components/charts/ChartWidgets";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { attendanceSummary, crowdAnalytics } from "@/api/analytics.api";
import { useUiStore } from "@/stores/uiStore";
import { crowdTrendData, withDemoFallback } from "@/mocks/mockData";

export function AnalyticsPage() {
  const demoMode = useUiStore((s) => s.demoMode);

  const summary = useQuery({ queryKey: ["attendance-summary"], queryFn: attendanceSummary });
  const crowd = useQuery({ queryKey: ["crowd"], queryFn: crowdAnalytics });

  if (summary.isLoading && !demoMode) return <LoadingSkeleton />;

  const byStatus = summary.data?.by_status ?? { present: 180, absent: 12, late: 8 };
  const pieData = Object.entries(byStatus).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" description="Attendance and crowd insights" />
      <div className="grid gap-4 lg:grid-cols-2">
        <AttendancePieChart data={pieData} />
        <CrowdLineChart data={crowdTrendData} />
      </div>
    </div>
  );
}
