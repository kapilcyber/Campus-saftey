import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { VerificationBadge } from "@/components/attendance/AttendanceBadges";
import { confirmVerification, faceVerificationQueue, rejectVerification } from "@/api/face.api";

export function FaceReviewPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["face-verifications"], queryFn: () => faceVerificationQueue("pending") });

  const confirm = useMutation({ mutationFn: confirmVerification, onSuccess: () => qc.invalidateQueries({ queryKey: ["face-verifications"] }) });
  const reject = useMutation({ mutationFn: rejectVerification, onSuccess: () => qc.invalidateQueries({ queryKey: ["face-verifications"] }) });

  if (isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader title="Face Verification Queue" description="Review low-confidence face recognition matches" />
      <div className="space-y-3">
        {(data ?? []).map((e) => (
          <GlassCard key={e.id} className="flex items-center justify-between">
            <div>
              <p className="font-medium">{e.person_name || e.person_id.slice(0, 8)}</p>
              <p className="text-sm text-muted-foreground">{format(new Date(e.event_at), "PPp")} · confidence {e.confidence?.toFixed(2)} · {e.camera_name || "camera"}</p>
              <VerificationBadge status={e.verification_status} />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => confirm.mutate(e.id)}>Confirm</Button>
              <Button size="sm" variant="outline" onClick={() => reject.mutate(e.id)}>Reject</Button>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
