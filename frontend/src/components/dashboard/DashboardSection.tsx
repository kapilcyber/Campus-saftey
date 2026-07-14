import type { LucideIcon } from "lucide-react";
import { GlassCard } from "@/components/glass/GlassCard";
import { cn } from "@/lib/utils";

const accents = {
  emerald: "from-emerald-500/20 via-emerald-500/5 to-transparent border-emerald-500/20 text-emerald-400",
  blue: "from-sky-500/20 via-sky-500/5 to-transparent border-sky-500/20 text-sky-400",
  amber: "from-amber-500/20 via-amber-500/5 to-transparent border-amber-500/20 text-amber-400",
  violet: "from-violet-500/20 via-violet-500/5 to-transparent border-violet-500/20 text-violet-400",
  rose: "from-rose-500/20 via-rose-500/5 to-transparent border-rose-500/20 text-rose-400",
} as const;

export type DashboardAccent = keyof typeof accents;

interface DashboardSectionProps {
  title: string;
  description?: string;
  icon: LucideIcon;
  accent?: DashboardAccent;
  children: React.ReactNode;
  className?: string;
}

export function DashboardSection({
  title,
  description,
  icon: Icon,
  accent = "emerald",
  children,
  className,
}: DashboardSectionProps) {
  return (
    <GlassCard
      className={cn(
        "overflow-hidden border bg-gradient-to-br p-0",
        accents[accent],
        className
      )}
    >
      <div className="flex items-center gap-3 border-b border-white/5 px-5 py-4">
        <div className={cn("rounded-lg bg-background/40 p-2", accents[accent].split(" ").pop())}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold tracking-wide">{title}</h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      <div className="p-4">{children}</div>
    </GlassCard>
  );
}
