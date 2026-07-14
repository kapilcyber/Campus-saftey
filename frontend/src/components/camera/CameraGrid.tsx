import { Camera } from "lucide-react";
import { useCameraStream } from "@/hooks/useCameraStream";
import type { Camera as CameraType } from "@/types/api.types";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { cn } from "@/lib/utils";

export function CameraTile({
  camera,
  stream = true,
  onClick,
}: {
  camera: CameraType;
  stream?: boolean;
  onClick?: () => void;
}) {
  const { frame } = useCameraStream(camera.external_id, stream && camera.status === "online");

  return (
    <GlassCard
      className={cn("cursor-pointer overflow-hidden p-0", onClick && "hover:ring-2 hover:ring-primary/30")}
      onClick={onClick}
    >
      <div className="relative aspect-video bg-black/40">
        {frame ? (
          <img src={frame} alt={camera.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <Camera className="h-10 w-10 opacity-40" />
          </div>
        )}
        <div className="absolute left-2 top-2 flex items-center gap-2">
          <Badge variant={camera.status === "online" ? "online" : "offline"}>{camera.status}</Badge>
        </div>
      </div>
      <div className="p-3">
        <p className="text-sm font-medium">{camera.name}</p>
        <p className="text-xs text-muted-foreground">{camera.external_id}</p>
      </div>
    </GlassCard>
  );
}

export function CameraGrid({ cameras, limit = 4 }: { cameras: CameraType[]; limit?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cameras.slice(0, limit).map((c) => (
        <CameraTile key={c.id} camera={c} stream />
      ))}
    </div>
  );
}
