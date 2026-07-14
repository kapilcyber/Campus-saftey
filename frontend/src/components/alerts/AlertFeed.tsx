import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import type { Alert } from "@/types/api.types";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { EmptyState } from "@/components/feedback/EmptyState";
import { cn } from "@/lib/utils";

export function AlertBadge({ severity }: { severity: string }) {
  const v = ["critical", "high", "medium", "low"].includes(severity) ? severity : "medium";
  return <Badge variant={v}>{severity}</Badge>;
}

export function AlertFeed({ alerts, title, compact }: { alerts: Alert[]; title?: string; compact?: boolean }) {
  return (
    <GlassCard className={cn("flex h-full flex-col", compact ? "p-4" : undefined)}>
      {title && (
        <div className="mb-4">
          <h3 className="text-sm font-semibold">{title}</h3>
          {!compact && <p className="text-xs text-muted-foreground">Real-time security events</p>}
        </div>
      )}
      {alerts.length === 0 ? (
        <EmptyState title="No alerts" description="All clear for now" />
      ) : (
        <div className={cn("flex-1 space-y-2", !compact && "max-h-96 overflow-y-auto")}>
          <AnimatePresence initial={false}>
            {alerts.slice(0, compact ? 5 : 20).map((a) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-start justify-between gap-2 rounded-xl border border-border/50 bg-background/30 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.message}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.alert_type} · {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                  </p>
                </div>
                <AlertBadge severity={a.severity} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </GlassCard>
  );
}
