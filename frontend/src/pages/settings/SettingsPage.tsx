import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/layouts/PageHeader";
import { GlassCard } from "@/components/glass/GlassCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { CameraIngestControl } from "@/components/camera/CameraIngestControl";
import { healthCheck } from "@/api/analytics.api";
import { listRetentionPolicies, updateRetentionPolicy, listAccessLogs } from "@/api/compliance.api";
import { useUiStore } from "@/stores/uiStore";
import { useThemeStore } from "@/stores/themeStore";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function SettingsPage() {
  const demoMode = useUiStore((s) => s.demoMode);
  const toggleDemoMode = useUiStore((s) => s.toggleDemoMode);
  const alertSoundEnabled = useUiStore((s) => s.alertSoundEnabled);
  const toggleAlertSound = useUiStore((s) => s.toggleAlertSound);
  const theme = useThemeStore((s) => s.theme);
  const qc = useQueryClient();

  const health = useQuery({ queryKey: ["health"], queryFn: healthCheck, retry: false, refetchInterval: 30000 });
  const policies = useQuery({ queryKey: ["retention"], queryFn: listRetentionPolicies });
  const accessLogs = useQuery({ queryKey: ["access-logs"], queryFn: listAccessLogs });

  const updatePolicy = useMutation({
    mutationFn: ({ type, days }: { type: string; days: number }) =>
      updateRetentionPolicy(type, { retention_days: days, action: "delete", is_active: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["retention"] }),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Application preferences, privacy, and system health" />
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="privacy">Privacy & DPDP</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="grid gap-4 md:grid-cols-2">
          <GlassCard className="space-y-4">
            <h3 className="font-semibold">Appearance</h3>
            <div className="flex items-center justify-between">
              <Label>Theme ({theme})</Label>
              <ThemeToggle />
            </div>
          </GlassCard>
          <GlassCard className="space-y-4">
            <h3 className="font-semibold">Alerts</h3>
            <Button variant="outline" onClick={toggleAlertSound}>{alertSoundEnabled ? "Sounds enabled" : "Sounds disabled"}</Button>
          </GlassCard>
          <GlassCard className="space-y-4">
            <h3 className="font-semibold">Demo Mode</h3>
            <Button variant={demoMode ? "default" : "outline"} onClick={toggleDemoMode}>{demoMode ? "Demo ON" : "Demo OFF"}</Button>
          </GlassCard>
          <CameraIngestControl />
          <GlassCard className="space-y-4 md:col-span-2">
            <h3 className="font-semibold">API Health</h3>
            {health.data && (
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between"><span>Status</span><Badge variant="low">{health.data.status}</Badge></div>
                <div className="flex justify-between"><span>Database</span><span>{health.data.database}</span></div>
                <div className="flex justify-between"><span>Redis</span><span>{health.data.redis}</span></div>
                <div className="flex justify-between"><span>Pipeline</span><span>{health.data.pipeline_detection ? "running" : "stopped"}</span></div>
              </div>
            )}
          </GlassCard>
        </TabsContent>
        <TabsContent value="privacy" className="space-y-4">
          <GlassCard>
            <h3 className="mb-4 font-semibold">Data Retention Policies</h3>
            <div className="space-y-3">
              {(policies.data ?? []).map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <span className="w-40 text-sm">{p.resource_type}</span>
                  <Input
                    type="number"
                    className="max-w-[100px]"
                    defaultValue={p.retention_days}
                    onBlur={(e) => updatePolicy.mutate({ type: p.resource_type, days: Number(e.target.value) })}
                  />
                  <span className="text-sm text-muted-foreground">days · {p.action}</span>
                </div>
              ))}
            </div>
          </GlassCard>
          <GlassCard>
            <h3 className="mb-4 font-semibold">Access Logs</h3>
            <div className="max-h-64 space-y-2 overflow-y-auto text-sm">
              {(accessLogs.data ?? []).map((log: { id: string; resource_type: string; action: string; created_at: string }) => (
                <div key={log.id} className="flex justify-between border-b border-border/30 pb-1">
                  <span>{log.action} · {log.resource_type}</span>
                  <span className="text-muted-foreground">{new Date(log.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
