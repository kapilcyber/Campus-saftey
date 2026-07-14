import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiStatProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  highlight?: boolean;
}

export function KpiStat({ label, value, icon: Icon, trend, highlight }: KpiStatProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border border-white/5 bg-background/25 px-4 py-3 transition-colors hover:bg-background/40",
        highlight && "border-primary/30 bg-primary/5"
      )}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-bold tabular-nums tracking-tight">{value}</p>
        {trend && <p className="truncate text-[10px] text-primary">{trend}</p>}
      </div>
    </div>
  );
}
