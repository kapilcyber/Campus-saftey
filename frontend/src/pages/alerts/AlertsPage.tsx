import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/layouts/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { AlertFeed } from "@/components/alerts/AlertFeed";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { acknowledgeAlert, listAlerts } from "@/api/alerts.api";
import { useUiStore } from "@/stores/uiStore";
import { mockAlerts, withDemoFallback } from "@/mocks/mockData";
import { GlassCard } from "@/components/glass/GlassCard";
import { Badge } from "@/components/ui/badge";

export function AlertsPage() {
  const qc = useQueryClient();
  const demoMode = useUiStore((s) => s.demoMode);
  const alertSoundEnabled = useUiStore((s) => s.alertSoundEnabled);
  const toggleAlertSound = useUiStore((s) => s.toggleAlertSound);
  const liveAlerts = useUiStore((s) => s.liveAlerts);

  const { data, isLoading } = useQuery({ queryKey: ["alerts"], queryFn: () => listAlerts() });
  const alerts = withDemoFallback(data ?? [], mockAlerts, demoMode);
  const merged = [...liveAlerts, ...alerts];

  const ack = useMutation({
    mutationFn: acknowledgeAlert,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts"] }),
  });

  const bySeverity = (sev: string) => merged.filter((a) => a.severity === sev);

  if (isLoading && !demoMode) return <LoadingSkeleton />;

  return (
    <div>
      <PageHeader
        title="Alert Center"
        description="Real-time security alerts"
        actions={
          <Button variant="outline" onClick={toggleAlertSound}>
            Alert sounds: {alertSoundEnabled ? "On" : "Off"}
          </Button>
        }
      />
      <Tabs defaultValue="critical">
        <TabsList>
          <TabsTrigger value="critical">Critical ({bySeverity("critical").length})</TabsTrigger>
          <TabsTrigger value="high">High ({bySeverity("high").length})</TabsTrigger>
          <TabsTrigger value="medium">Medium ({bySeverity("medium").length})</TabsTrigger>
        </TabsList>
        {(["critical", "high", "medium"] as const).map((sev) => (
          <TabsContent key={sev} value={sev}>
            <GlassCard className="space-y-2">
              {bySeverity(sev).map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl border border-border/50 p-3">
                  <div>
                    <p className="font-medium">{a.message}</p>
                    <p className="text-xs text-muted-foreground">{a.alert_type} · {a.status}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={a.severity}>{a.severity}</Badge>
                    {a.status === "open" && (
                      <Button size="sm" onClick={() => ack.mutate(a.id)} disabled={demoMode}>
                        Acknowledge
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {bySeverity(sev).length === 0 && <AlertFeed alerts={[]} />}
            </GlassCard>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
