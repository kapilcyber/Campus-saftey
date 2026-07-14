import { cn } from "@/lib/utils";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: boolean;
}

export function GlassCard({ className, glow, children, ...props }: GlassCardProps) {
  return (
    <div
      className={cn(
        "glass-card p-6",
        glow && "ring-1 ring-primary/20 bg-gradient-to-br from-primary/5 to-transparent",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
