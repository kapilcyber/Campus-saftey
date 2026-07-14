import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Maximize2 } from "lucide-react";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { CameraGrid } from "@/components/camera/CameraGrid";
import { listCameras } from "@/api/cameras.api";
import { useUiStore } from "@/stores/uiStore";
import { mockCameras, withDemoFallback } from "@/mocks/mockData";

export function MonitoringPage() {
  const demoMode = useUiStore((s) => s.demoMode);
  const [layout, setLayout] = useState<2 | 3 | 4>(2);
  const { data } = useQuery({ queryKey: ["cameras"], queryFn: listCameras });
  const cameras = withDemoFallback(data ?? [], mockCameras, demoMode);
  const limit = layout * layout;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Monitoring"
        description="Multi-camera live monitoring wall"
        actions={
          <div className="flex gap-2">
            {([2, 3, 4] as const).map((n) => (
              <Button key={n} variant={layout === n ? "default" : "outline"} size="sm" onClick={() => setLayout(n)}>{n}×{n}</Button>
            ))}
          </div>
        }
      />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 mb-4">
        {cameras.slice(0, 8).map((c) => (
          <GlassCard key={c.id} className="flex items-center justify-between p-3">
            <span className="text-sm">{c.name}</span>
            <Badge variant={c.status === "online" ? "low" : c.status === "degraded" ? "medium" : "offline"}>{c.status}</Badge>
          </GlassCard>
        ))}
      </div>
      <GlassCard>
        <CameraGrid cameras={cameras} limit={limit} />
      </GlassCard>
    </div>
  );
}
