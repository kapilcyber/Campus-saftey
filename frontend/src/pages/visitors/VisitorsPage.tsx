import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { LiveCameraCapture } from "@/components/camera/LiveCameraCapture";
import { VisitorCheckinButton } from "@/components/visitors/VisitorCheckinButton";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/axios";
import { checkoutVisitor, listActiveVisitors, registerVisitor } from "@/api/visitors.api";
import { useUiStore } from "@/stores/uiStore";
import { mockVisitors, withDemoFallback } from "@/mocks/mockData";
import type { Visitor } from "@/types/api.types";
import { cn } from "@/lib/utils";

const listAllVisitors = (params?: { status?: string; search?: string }) =>
  api.get<Visitor[]>("/visitors", { params }).then((r) => r.data);

type VisitorTab = "active" | "register" | "history";

export function VisitorsPage() {
  const qc = useQueryClient();
  const demoMode = useUiStore((s) => s.demoMode);
  const [searchParams, setSearchParams] = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const tab = (searchParams.get("tab") as VisitorTab) || "active";

  const [photo, setPhoto] = useState<File | null>(null);
  const [captureKey, setCaptureKey] = useState(0);
  const [form, setForm] = useState({
    full_name: "", purpose: "", host_name: "", department: "", mobile: "", email: "",
    gov_id_type: "", gov_id_number: "", badge_hours: "8",
  });
  const [search, setSearch] = useState("");
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  const active = useQuery({ queryKey: ["visitors-active"], queryFn: listActiveVisitors });
  const history = useQuery({ queryKey: ["visitors-all", search], queryFn: () => listAllVisitors({ search: search || undefined }) });
  const visitors = withDemoFallback(active.data ?? [], mockVisitors, demoMode);

  const register = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append("full_name", form.full_name.trim());
      fd.append("badge_hours", form.badge_hours || "8");
      (["purpose", "host_name", "department", "mobile", "email", "gov_id_type", "gov_id_number"] as const).forEach((k) => {
        const v = form[k].trim();
        if (v) fd.append(k, v);
      });
      if (photo) fd.append("photo", photo);
      return registerVisitor(fd);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["visitors"] });
      qc.invalidateQueries({ queryKey: ["visitors-active"] });
      qc.invalidateQueries({ queryKey: ["visitors-all"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
      setForm({ full_name: "", purpose: "", host_name: "", department: "", mobile: "", email: "", gov_id_type: "", gov_id_number: "", badge_hours: "8" });
      setPhoto(null);
      setCaptureKey((k) => k + 1);
    },
  });

  const invalidateVisitors = () => {
    qc.invalidateQueries({ queryKey: ["visitors-active"] });
    qc.invalidateQueries({ queryKey: ["visitors-all"] });
    qc.invalidateQueries({ queryKey: ["visitors"] });
    qc.invalidateQueries({ queryKey: ["approvals"] });
  };

  const checkout = useMutation({
    mutationFn: checkoutVisitor,
    onSuccess: invalidateVisitors,
  });

  const setTab = (value: VisitorTab) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", value);
    if (value !== "active") next.delete("highlight");
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    if (!highlightId || tab !== "active") return;
    const row = rowRefs.current[highlightId];
    if (row) {
      row.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightId, tab, visitors]);

  if (active.isLoading && !demoMode) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader title="Visitor Management" description="Register, approve, check-in and monitor visitors" />
      <Tabs value={tab} onValueChange={(v) => setTab(v as VisitorTab)}>
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="register">Register</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        <TabsContent value="register">
          <GlassCard className="max-w-4xl">
            <h3 className="mb-4 font-medium">Visitor Registration</h3>
            <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
              <div className="space-y-3">
                {(["full_name", "purpose", "host_name", "department", "mobile", "email", "gov_id_type", "gov_id_number"] as const).map((f) => (
                  <div key={f}>
                    <Label>{f.replace(/_/g, " ")}</Label>
                    <Input value={form[f]} onChange={(e) => setForm({ ...form, [f]: e.target.value })} />
                  </div>
                ))}
              </div>
              <LiveCameraCapture
                key={captureKey}
                onCapture={setPhoto}
                onSubmit={() => register.mutate()}
                canSubmit={!!form.full_name && !!photo}
                submitPending={register.isPending}
              />
            </div>
          </GlassCard>
        </TabsContent>
        <TabsContent value="active">
          <GlassCard className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-muted-foreground">
                  <th className="p-4">Name</th><th className="p-4">Host</th><th className="p-4">Status</th><th className="p-4">Check-in</th><th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visitors.map((v) => (
                  <tr
                    key={v.id}
                    ref={(el) => { rowRefs.current[v.id] = el; }}
                    className={cn(
                      "border-b border-border/30",
                      highlightId === v.id && "bg-primary/10 ring-1 ring-inset ring-primary/30",
                    )}
                  >
                    <td className="p-4 font-medium">{v.full_name}</td>
                    <td className="p-4">{v.host_name || "—"}</td>
                    <td className="p-4"><Badge variant="medium">{v.visit_status || v.status}</Badge></td>
                    <td className="p-4">{v.checkin_at ? format(new Date(v.checkin_at), "PPp") : "—"}</td>
                    <td className="p-4 flex gap-2">
                      {v.approval_status === "approved" && v.visit_status !== "checked_in" && (
                        <VisitorCheckinButton visitorId={v.id} />
                      )}
                      {v.visit_status === "checked_in" && (
                        <Button size="sm" variant="outline" onClick={() => checkout.mutate(v.id)} disabled={checkout.isPending}>
                          Check out
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCard>
        </TabsContent>
        <TabsContent value="history">
          <GlassCard className="mb-4"><Input placeholder="Search visitors" value={search} onChange={(e) => setSearch(e.target.value)} /></GlassCard>
          <GlassCard className="space-y-2">
            {(history.data ?? []).map((v) => (
              <div key={v.id} className="flex justify-between rounded-lg border border-border/50 p-3 text-sm">
                <span>{v.full_name} · {v.purpose}</span>
                <Badge variant="low">{v.visit_status || v.status}</Badge>
              </div>
            ))}
          </GlassCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
