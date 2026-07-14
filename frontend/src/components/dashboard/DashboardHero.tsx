import { Activity, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface HeroStat {
  label: string;
  value: string | number;
  sub?: string;
}

interface DashboardHeroProps {
  stats: HeroStat[];
  alertCount: number;
  cameraOnline: number;
  cameraTotal: number;
}

export function DashboardHero({ stats, alertCount, cameraOnline, cameraTotal }: DashboardHeroProps) {
  const status = alertCount > 5 ? "elevated" : alertCount > 0 ? "watch" : "normal";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-card/80 via-card/50 to-primary/5 p-6 shadow-xl backdrop-blur-xl">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-sky-500/10 blur-3xl" />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={status === "normal" ? "low" : status === "watch" ? "medium" : "critical"}
              className="gap-1.5"
            >
              <Activity className="h-3 w-3" />
              {status === "normal" ? "All systems normal" : status === "watch" ? "Active monitoring" : "Elevated alert level"}
            </Badge>
            <Badge variant="medium" className="gap-1.5">
              <Shield className="h-3 w-3" />
              Cameras {cameraOnline}/{cameraTotal} online
            </Badge>
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Security Command Center</h1>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Real-time campus safety — attendance, visitors, rooms, cameras, and threat monitoring in one view.
            </p>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 lg:max-w-2xl">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-white/5 bg-background/30 px-4 py-3 text-center backdrop-blur-sm"
            >
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{s.label}</p>
              <p className={cn("mt-1 text-2xl font-bold tabular-nums tracking-tight")}>{s.value}</p>
              {s.sub && <p className="mt-0.5 text-[10px] text-muted-foreground">{s.sub}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
