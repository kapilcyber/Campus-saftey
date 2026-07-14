import { Badge } from "@/components/ui/badge";

const variants: Record<string, "low" | "medium" | "high" | "critical"> = {
  present: "low",
  late: "medium",
  absent: "critical",
  present_outside_session: "high",
};

export function AttendanceStatusBadge({ status }: { status: string }) {
  return <Badge variant={variants[status] || "medium"}>{status.replace(/_/g, " ")}</Badge>;
}

export function VerificationBadge({ status }: { status?: string }) {
  const v = status || "pending";
  const map: Record<string, "low" | "medium" | "high" | "critical"> = {
    verified: "low",
    pending: "medium",
    failed: "critical",
  };
  return <Badge variant={map[v] || "medium"}>{v}</Badge>;
}

export function MethodBadge({ method }: { method?: string }) {
  return <Badge variant="medium">{method?.replace(/_/g, " ") || "unknown"}</Badge>;
}
