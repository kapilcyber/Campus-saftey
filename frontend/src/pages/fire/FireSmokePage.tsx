import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { differenceInMinutes } from "date-fns";
import { AlertTriangle } from "lucide-react";
import { PageHeader } from "@/layouts/PageHeader";
import { AlertFeed } from "@/components/alerts/AlertFeed";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { listAlerts } from "@/api/alerts.api";
import { useUiStore } from "@/stores/uiStore";
import { mockAlerts, withDemoFallback } from "@/mocks/mockData";

export function FireSmokePage() {
  const demoMode = useUiStore((s) => s.demoMode);
  const { data, isLoading } = useQuery({ queryKey: ["alerts"], queryFn: () => listAlerts() });
  const alerts = withDemoFallback(data ?? [], mockAlerts, demoMode);

  const fireAlerts = useMemo(
    () => alerts.filter((a) => ["fire", "smoke"].includes(a.alert_type)),
    [alerts]
  );

  const recentCritical = fireAlerts.some(
    (a) => a.severity === "critical" && differenceInMinutes(new Date(), new Date(a.created_at)) < 5
  );

  if (isLoading && !demoMode) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader title="Fire & Smoke Monitoring" description="Filtered hazard detection feed" />
      {recentCritical && (
        <div className="flex items-center gap-3 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          <AlertTriangle className="h-6 w-6" />
          <div>
            <p className="font-semibold">Critical fire/smoke alert in the last 5 minutes</p>
            <p className="text-sm opacity-90">Dispatch response team immediately</p>
          </div>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <AlertFeed alerts={fireAlerts} title="Fire & Smoke Alerts" />
        <GlassCard>
          <h3 className="mb-4 text-sm font-medium text-muted-foreground">Heatmap (placeholder)</h3>
          <div className="grid grid-cols-6 gap-1">
            {Array.from({ length: 36 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded"
                style={{
                  background: `hsl(${0 + (i % 6) * 15} ${40 + (i % 4) * 15}% ${20 + (i % 5) * 12}%)`,
                  opacity: fireAlerts.length > 0 ? 0.4 + (i % 3) * 0.2 : 0.15,
                }}
              />
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
