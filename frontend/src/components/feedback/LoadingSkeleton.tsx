import { Skeleton } from "@/components/ui/skeleton";
import { GlassCard } from "@/components/glass/GlassCard";

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <GlassCard className="space-y-4">
      <Skeleton className="h-6 w-1/3" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </GlassCard>
  );
}
