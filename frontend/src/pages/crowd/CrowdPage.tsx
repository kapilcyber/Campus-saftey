import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/layouts/PageHeader";
import { GlassCard } from "@/components/glass/GlassCard";
import { Badge } from "@/components/ui/badge";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { crowdAnalytics } from "@/api/analytics.api";
import { useUiStore } from "@/stores/uiStore";
import { mockCrowd, withDemoFallback } from "@/mocks/mockData";
import { cn } from "@/lib/utils";

export function CrowdPage() {
  const demoMode = useUiStore((s) => s.demoMode);
  const { data, isLoading } = useQuery({ queryKey: ["crowd"], queryFn: crowdAnalytics });
  const zones = withDemoFallback(data ?? [], mockCrowd, demoMode);

  if (isLoading && !demoMode) return <LoadingSkeleton />;

  return (
    <div>
      <PageHeader title="Crowd Monitoring" description="Zone occupancy and threshold alerts" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {zones.map((z) => {
          const pct = Math.round((z.current_count / z.max_occupancy) * 100);
          const breach = z.current_count > z.max_occupancy;
          return (
            <GlassCard key={z.zone_id} className={cn(breach && "ring-2 ring-destructive/50")}>
              <div className="flex items-start justify-between">
                <h3 className="font-semibold">{z.zone_name}</h3>
                {breach && <Badge variant="critical">Breach</Badge>}
              </div>
              <p className="mt-4 text-3xl font-bold">
                {z.current_count}
                <span className="text-lg text-muted-foreground"> / {z.max_occupancy}</span>
              </p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all", breach ? "bg-destructive" : "bg-primary")}
                  style={{ width: `${Math.min(pct, 100)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{pct}% capacity</p>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
