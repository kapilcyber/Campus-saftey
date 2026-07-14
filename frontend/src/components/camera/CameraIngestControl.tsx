import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Brain, Video, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { ingestStart, ingestStatus, ingestStop } from "@/api/cameras.api";
import { useAuth } from "@/hooks/useAuth";

function WorkerBadge({ label, on }: { label: string; on: boolean }) {
  return (
    <Badge variant={on ? "online" : "offline"} className="text-xs">
      {label}: {on ? "ON" : "OFF"}
    </Badge>
  );
}

export function CameraIngestControl({ compact }: { compact?: boolean }) {
  const { hasRole } = useAuth();
  const qc = useQueryClient();
  const isAdmin = hasRole("admin");

  const status = useQuery({
    queryKey: ["camera-ingest"],
    queryFn: ingestStatus,
    refetchInterval: 5000,
  });

  const start = useMutation({
    mutationFn: ingestStart,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["camera-ingest"] });
      qc.invalidateQueries({ queryKey: ["cameras"] });
      qc.invalidateQueries({ queryKey: ["health"] });
      qc.invalidateQueries({ queryKey: ["crowd"] });
      qc.invalidateQueries({ queryKey: ["alerts"] });
    },
  });

  const stop = useMutation({
    mutationFn: ingestStop,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["camera-ingest"] });
      qc.invalidateQueries({ queryKey: ["cameras"] });
      qc.invalidateQueries({ queryKey: ["health"] });
    },
  });

  const ingestOn = status.data?.ingest ?? status.data?.running ?? false;
  const streams = status.data?.stream_count ?? 0;
  const detection = status.data?.detection ?? false;
  const face = status.data?.face ?? false;
  const alerts = status.data?.alerts ?? false;
  const busy = start.isPending || stop.isPending;

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={ingestOn ? "online" : "offline"}>
          Pipeline {ingestOn ? "ON" : "OFF"}
        </Badge>
        {isAdmin && (
          <Button
            size="sm"
            variant={ingestOn ? "outline" : "default"}
            disabled={busy}
            onClick={() => (ingestOn ? stop.mutate() : start.mutate())}
          >
            {ingestOn ? (
              <>
                <VideoOff className="mr-1 h-4 w-4" /> Stop
              </>
            ) : (
              <>
                <Video className="mr-1 h-4 w-4" /> Start
              </>
            )}
          </Button>
        )}
      </div>
    );
  }

  return (
    <GlassCard className="space-y-4 md:col-span-2">
      <div className="flex items-center gap-2">
        <Brain className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">AI Safety Pipeline</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Starts camera ingest, YOLO detection, face recognition, and alert persistence. Requires Redis.
      </p>
      <div className="flex flex-wrap gap-2">
        <WorkerBadge label="Ingest" on={ingestOn} />
        <WorkerBadge label="Detection" on={detection} />
        <WorkerBadge label="Face" on={face} />
        <WorkerBadge label="Alerts" on={alerts} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 text-sm">
          {ingestOn && (
            <p className="text-muted-foreground">{streams} active camera stream(s)</p>
          )}
        </div>
        {isAdmin ? (
          <Button
            variant={ingestOn ? "outline" : "default"}
            disabled={busy || status.isLoading}
            onClick={() => (ingestOn ? stop.mutate() : start.mutate())}
          >
            {ingestOn ? (
              <>
                <VideoOff className="mr-2 h-4 w-4" /> Stop pipeline
              </>
            ) : (
              <>
                <Video className="mr-2 h-4 w-4" /> Start pipeline
              </>
            )}
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">Admin can start/stop the pipeline</p>
        )}
      </div>
    </GlassCard>
  );
}
