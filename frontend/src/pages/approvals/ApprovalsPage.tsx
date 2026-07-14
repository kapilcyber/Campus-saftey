import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VisitorCheckinButton } from "@/components/visitors/VisitorCheckinButton";
import { approveRequest, listApprovals, rejectRequest } from "@/api/approvals.api";
import { listActiveVisitors } from "@/api/visitors.api";
import { useAuth } from "@/hooks/useAuth";

type StatusTab = "pending" | "ready";
type FilterTab = "all" | "visitor" | "camera" | "camera_assignment";

export function ApprovalsPage() {
  const qc = useQueryClient();
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin");
  const [searchParams, setSearchParams] = useSearchParams();

  const statusTab = (searchParams.get("tab") as StatusTab) || "pending";
  const filterTab = (searchParams.get("filter") as FilterTab) || "all";

  const pending = useQuery({
    queryKey: ["approvals", "pending"],
    queryFn: () => listApprovals("pending"),
    enabled: statusTab === "pending",
  });

  const readyVisitors = useQuery({
    queryKey: ["visitors-active"],
    queryFn: listActiveVisitors,
    enabled: statusTab === "ready",
  });

  const readyForEntry = useMemo(
    () =>
      (readyVisitors.data ?? []).filter(
        (v) => v.approval_status === "approved" && v.visit_status !== "checked_in",
      ),
    [readyVisitors.data],
  );

  const invalidateAfterDecision = () => {
    qc.invalidateQueries({ queryKey: ["approvals"] });
    qc.invalidateQueries({ queryKey: ["visitors-active"] });
    qc.invalidateQueries({ queryKey: ["visitors-all"] });
    qc.invalidateQueries({ queryKey: ["visitors"] });
  };

  const approve = useMutation({
    mutationFn: (id: string) => approveRequest(id),
    onSuccess: invalidateAfterDecision,
  });
  const reject = useMutation({
    mutationFn: (id: string) => rejectRequest(id),
    onSuccess: invalidateAfterDecision,
  });

  const setStatusTab = (tab: StatusTab) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    if (tab === "ready") next.delete("filter");
    setSearchParams(next, { replace: true });
  };

  const setFilterTab = (filter: FilterTab) => {
    const next = new URLSearchParams(searchParams);
    next.set("filter", filter);
    setSearchParams(next, { replace: true });
  };

  const pendingData = pending.data ?? [];
  const byType = (type: string) => pendingData.filter((a) => a.entity_type === type);
  const pendingFiltered =
    filterTab === "all" ? pendingData : byType(filterTab);

  const isLoading = statusTab === "pending" ? pending.isLoading : readyVisitors.isLoading;
  if (isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Approval Queue" : "Visitor Approvals"}
        description={
          isAdmin
            ? "Review and approve pending requests"
            : "Track visitor approvals and check in approved guests"
        }
      />

      <Tabs value={statusTab} onValueChange={(v) => setStatusTab(v as StatusTab)}>
        <TabsList>
          <TabsTrigger value="pending">
            Pending ({pendingData.length})
          </TabsTrigger>
          <TabsTrigger value="ready">
            Ready for entry ({readyForEntry.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <Tabs value={filterTab} onValueChange={(v) => setFilterTab(v as FilterTab)}>
            <TabsList>
              <TabsTrigger value="all">All ({pendingData.length})</TabsTrigger>
              <TabsTrigger value="visitor">Visitors ({byType("visitor").length})</TabsTrigger>
              <TabsTrigger value="camera">Cameras ({byType("camera").length})</TabsTrigger>
              <TabsTrigger value="camera_assignment">
                Assignments ({byType("camera_assignment").length})
              </TabsTrigger>
            </TabsList>
            {(["all", "visitor", "camera", "camera_assignment"] as const).map((tab) => (
              <TabsContent key={tab} value={tab}>
                <div className="space-y-3">
                  {(tab === "all" ? pendingFiltered : byType(tab)).length === 0 ? (
                    <GlassCard className="text-sm text-muted-foreground">No pending approvals</GlassCard>
                  ) : (
                    (tab === "all" ? pendingFiltered : byType(tab)).map((a) => (
                      <GlassCard key={a.id} className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant="medium">{a.entity_type}</Badge>
                            <span className="font-medium">
                              {(a.metadata_json?.full_name as string) || a.entity_id.slice(0, 8)}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {a.created_at ? format(new Date(a.created_at), "PPp") : ""}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {isAdmin ? (
                            <>
                              <Button size="sm" onClick={() => approve.mutate(a.id)} disabled={approve.isPending}>
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => reject.mutate(a.id)}
                                disabled={reject.isPending}
                              >
                                Reject
                              </Button>
                            </>
                          ) : (
                            <Badge variant="medium">Waiting for admin</Badge>
                          )}
                        </div>
                      </GlassCard>
                    ))
                  )}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </TabsContent>

        <TabsContent value="ready">
          <div className="space-y-3">
            {readyForEntry.length === 0 ? (
              <GlassCard className="text-sm text-muted-foreground">
                No visitors ready for entry. Approved guests will appear here.
              </GlassCard>
            ) : (
              readyForEntry.map((v) => (
                <GlassCard key={v.id} className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="low">approved</Badge>
                      <span className="font-medium">{v.full_name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Host: {v.host_name || "—"} · {v.purpose || "No purpose listed"}
                    </p>
                  </div>
                  <VisitorCheckinButton visitorId={v.id} />
                </GlassCard>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
