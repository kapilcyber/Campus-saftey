import { cn } from "@/lib/utils";

export function StudentAvatar({ name, photoUrl, className }: { name?: string; photoUrl?: string; className?: string }) {
  const initials = name?.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "?";
  if (photoUrl) {
    return <img src={photoUrl} alt={name} className={cn("h-9 w-9 rounded-full object-cover", className)} />;
  }
  return (
    <div className={cn("flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-xs font-medium text-primary", className)}>
      {initials}
    </div>
  );
}
