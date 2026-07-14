import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { createIncident, listIncidents, resolveIncident } from "@/api/alerts.api";
import { useUiStore } from "@/stores/uiStore";
import { mockIncidents, withDemoFallback } from "@/mocks/mockData";
import type { Incident } from "@/types/api.types";

const columns = ["open", "assigned", "resolved"] as const;

export function IncidentsPage() {
  const qc = useQueryClient();
  const demoMode = useUiStore((s) => s.demoMode);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [resolveId, setResolveId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  const { data, isLoading } = useQuery({ queryKey: ["incidents"], queryFn: () => listIncidents() });
  const incidents = withDemoFallback(data ?? [], mockIncidents, demoMode);

  const create = useMutation({
    mutationFn: () => createIncident({ title, status: "open" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["incidents"] });
      setShowCreate(false);
      setTitle("");
    },
  });

  const resolve = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) => resolveIncident(id, notes),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["incidents"] });
      setResolveId(null);
      setNotes("");
    },
  });

  const byStatus = (status: string) => incidents.filter((i) => i.status === status);

  if (isLoading && !demoMode) return <LoadingSkeleton />;

  return (
    <div>
      <PageHeader
        title="Incident Management"
        description="Track and resolve security incidents"
        actions={<Button onClick={() => setShowCreate(true)}>Create incident</Button>}
      />
      <div className="grid gap-4 md:grid-cols-3">
        {columns.map((col) => (
          <GlassCard key={col}>
            <h3 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">{col}</h3>
            <div className="space-y-2">
              {byStatus(col).map((inc: Incident) => (
                <div key={inc.id} className="rounded-xl border border-border/50 bg-background/30 p-3">
                  <p className="font-medium">{inc.title}</p>
                  {inc.status !== "resolved" && (
                    <Button size="sm" variant="outline" className="mt-2" onClick={() => setResolveId(inc.id)} disabled={demoMode}>
                      Resolve
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </GlassCard>
        ))}
      </div>
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <GlassCard className="w-full max-w-md space-y-4">
            <h3 className="font-semibold">New Incident</h3>
            <div><Label>Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div className="flex gap-2">
              <Button onClick={() => create.mutate()} disabled={demoMode}>Create</Button>
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </GlassCard>
        </div>
      )}
      {resolveId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <GlassCard className="w-full max-w-md space-y-4">
            <h3 className="font-semibold">Resolve Incident</h3>
            <div><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            <div className="flex gap-2">
              <Button onClick={() => resolve.mutate({ id: resolveId, notes })} disabled={demoMode}>Resolve</Button>
              <Button variant="outline" onClick={() => setResolveId(null)}>Cancel</Button>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
