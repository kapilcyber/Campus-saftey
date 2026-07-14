import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { CameraTile } from "@/components/camera/CameraGrid";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { CameraIngestControl } from "@/components/camera/CameraIngestControl";
import { createCamera, listCameras, listZones } from "@/api/cameras.api";
import { useAuth } from "@/hooks/useAuth";
import { useUiStore } from "@/stores/uiStore";
import { mockCameras, withDemoFallback } from "@/mocks/mockData";
import type { Camera } from "@/types/api.types";

const CAMERA_TYPES = ["front_face", "side_face", "corridor", "entrance", "exit", "indoor", "outdoor"];

export function CamerasPage() {
  const qc = useQueryClient();
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin");
  const demoMode = useUiStore((s) => s.demoMode);
  const [expanded, setExpanded] = useState<Camera | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: "", external_id: "", rtsp_url: "", zone_external_id: "gate-01",
    camera_type: "indoor", building: "", floor: "", location_name: "",
  });

  const { data, isLoading } = useQuery({ queryKey: ["cameras"], queryFn: listCameras });
  const zones = useQuery({ queryKey: ["zones"], queryFn: listZones });
  const cameras = withDemoFallback(data ?? [], mockCameras, demoMode);

  const addCamera = useMutation({
    mutationFn: () => createCamera({ ...form, fps_target: 2, enabled_modules: ["detection", "face"] }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cameras"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
      setShowAdd(false);
    },
  });

  if (isLoading && !demoMode) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Camera Monitoring"
        description="Live feeds, types, and approval status"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CameraIngestControl compact />
            {isAdmin && (
              <Button onClick={() => setShowAdd(true)}><Plus className="mr-2 h-4 w-4" /> Add camera</Button>
            )}
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cameras.map((c) => (
          <div key={c.id} onClick={() => setExpanded(c)} className="cursor-pointer">
            <CameraTile camera={c} />
            <div className="mt-1 flex flex-wrap gap-1 px-1">
              {c.camera_type && <Badge variant="medium">{c.camera_type}</Badge>}
              {c.approval_status === "pending" && <Badge variant="high">pending approval</Badge>}
              {!c.is_active && <Badge variant="offline">inactive</Badge>}
            </div>
          </div>
        ))}
      </div>
      {expanded && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onClick={() => setExpanded(null)}>
          <div className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <CameraTile camera={expanded} stream />
          </div>
        </div>
      )}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <GlassCard className="w-full max-w-lg space-y-3">
            <h3 className="font-semibold">Add Camera (requires approval)</h3>
            {(["name", "external_id", "rtsp_url", "building", "floor", "location_name"] as const).map((f) => (
              <div key={f}><Label>{f.replace(/_/g, " ")}</Label>
                <Input value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} />
              </div>
            ))}
            <div><Label>Zone</Label>
              <select className="h-10 w-full rounded-md border border-input bg-background/50 px-3 text-sm" value={form.zone_external_id} onChange={(e) => setForm({ ...form, zone_external_id: e.target.value })}>
                {(zones.data ?? []).map((z) => <option key={z.id} value={z.external_id}>{z.name}</option>)}
              </select>
            </div>
            <div><Label>Type</Label>
              <select className="h-10 w-full rounded-md border border-input bg-background/50 px-3 text-sm" value={form.camera_type} onChange={(e) => setForm({ ...form, camera_type: e.target.value })}>
                {CAMERA_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => addCamera.mutate()} disabled={demoMode}>Submit</Button>
              <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
