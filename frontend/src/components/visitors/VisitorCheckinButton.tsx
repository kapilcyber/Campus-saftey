import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { checkinVisitorById } from "@/api/visitors.api";

interface VisitorCheckinButtonProps {
  visitorId: string;
  size?: "default" | "sm" | "lg" | "icon";
}

export function VisitorCheckinButton({ visitorId, size = "sm" }: VisitorCheckinButtonProps) {
  const qc = useQueryClient();

  const checkin = useMutation({
    mutationFn: () => checkinVisitorById(visitorId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["visitors-active"] });
      qc.invalidateQueries({ queryKey: ["visitors-all"] });
      qc.invalidateQueries({ queryKey: ["visitors"] });
      qc.invalidateQueries({ queryKey: ["approvals"] });
    },
  });

  return (
    <Button size={size} onClick={() => checkin.mutate()} disabled={checkin.isPending}>
      {checkin.isPending ? "Checking in…" : "Check in"}
    </Button>
  );
}
