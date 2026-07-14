import { Monitor, DoorOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RoomLayout, RoomLayoutSeat } from "@/types/api.types";

interface RoomSeatMapProps {
  layout: RoomLayout;
  selected: string[];
  onToggle: (label: string) => void;
  maxSelectable?: number;
}

const statusStyles: Record<RoomLayoutSeat["status"] | "selected", string> = {
  available: "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/35 hover:scale-105 cursor-pointer",
  booked: "bg-rose-500/15 border-rose-500/30 text-rose-400/70 cursor-not-allowed",
  blocked: "bg-zinc-500/10 border-zinc-500/20 text-zinc-500 cursor-not-allowed",
  selected: "bg-primary/30 border-primary text-primary-foreground scale-105 ring-2 ring-primary/50 cursor-pointer",
};

const FRONT_LABELS: Record<string, string> = {
  whiteboard: "Whiteboard & Podium",
  instructor_station: "Instructor Station",
  stage: "Stage & Podium",
  presentation_screen: "Presentation Screen",
  facilitator: "Facilitator",
};

function LayoutLegend() {
  return (
    <div className="flex flex-wrap justify-center gap-4 border-t border-border/50 pt-4 text-xs">
      {(
        [
          ["available", "Available", "bg-emerald-500/30 border-emerald-500/50"],
          ["selected", "Selected", "bg-primary/40 border-primary"],
          ["booked", "Booked", "bg-rose-500/25 border-rose-500/40"],
          ["blocked", "Unavailable", "bg-zinc-500/20 border-zinc-500/30"],
        ] as const
      ).map(([key, label, cls]) => (
        <div key={key} className="flex items-center gap-2">
          <div className={cn("h-4 w-4 rounded border", cls)} />
          <span className="text-muted-foreground">{label}</span>
        </div>
      ))}
    </div>
  );
}

function LayoutFront({ front, variant }: { front: string; variant?: "wide" | "stage" }) {
  const label = FRONT_LABELS[front] ?? front.replace(/_/g, " ");
  return (
    <div className="mx-auto max-w-lg">
      <div
        className={cn(
          "rounded-t-xl border border-white/10 px-6 py-3 text-center",
          variant === "stage"
            ? "bg-gradient-to-b from-amber-500/15 to-transparent"
            : "bg-gradient-to-b from-sky-500/15 to-transparent"
        )}
      >
        <p className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
        {variant === "stage" ? (
          <div className="mx-auto mt-2 h-2 w-4/5 rounded-sm bg-amber-400/30" />
        ) : (
          <div className="mx-auto mt-2 h-8 w-full max-w-xs rounded border border-white/10 bg-background/30" />
        )}
      </div>
    </div>
  );
}

function SeatButton({
  seat,
  selected,
  onToggle,
  maxSelectable,
  shape = "default",
}: {
  seat: RoomLayoutSeat;
  selected: string[];
  onToggle: (label: string) => void;
  maxSelectable?: number;
  shape?: "default" | "desk" | "pc" | "chair";
}) {
  const isSelected = selected.includes(seat.label);
  const status = isSelected ? "selected" : seat.status;

  const handleClick = () => {
    if (seat.status === "booked" || seat.status === "blocked") return;
    if (!isSelected && maxSelectable && selected.length >= maxSelectable) return;
    onToggle(seat.label);
  };

  const shapeClass =
    shape === "desk"
      ? "h-8 w-10 rounded-md"
      : shape === "pc"
        ? "h-9 w-10 rounded-md"
        : shape === "chair"
          ? "h-8 w-8 rounded-full"
          : "h-8 w-8 rounded-md";

  return (
    <button
      type="button"
      disabled={seat.status === "booked" || seat.status === "blocked"}
      onClick={handleClick}
      title={`${seat.label} — ${status}`}
      className={cn(
        "flex items-center justify-center border text-[10px] font-medium transition-all",
        shapeClass,
        statusStyles[status]
      )}
    >
      {shape === "pc" ? <Monitor className="h-3.5 w-3.5" /> : seat.label.replace(/^[A-Z]+/, "") || seat.label}
    </button>
  );
}

function ClassroomLayout({ layout, selected, onToggle, maxSelectable }: RoomSeatMapProps) {
  const rows = [...new Set(layout.seats.map((s) => s.row))].sort();
  const aisles = new Set(layout.aisles ?? []);

  return (
    <div className="space-y-5">
      <LayoutFront front={layout.front} />
      <div className="flex justify-center">
        <div className="rounded-lg border border-dashed border-primary/30 bg-primary/5 px-8 py-2 text-xs text-muted-foreground">
          Teacher Desk
        </div>
      </div>
      <div className="overflow-x-auto px-2">
        <div className="inline-flex min-w-full flex-col items-center gap-2">
          {rows.map((row) => {
            const rowSeats = layout.seats.filter((s) => s.row === row).sort((a, b) => a.col - b.col);
            return (
              <div key={row} className="flex items-center gap-1.5">
                <span className="w-6 shrink-0 text-center text-xs font-semibold text-muted-foreground">{row}</span>
                {rowSeats.map((seat) => (
                  <div key={seat.label} className="flex items-center gap-1.5">
                    <SeatButton seat={seat} selected={selected} onToggle={onToggle} maxSelectable={maxSelectable} shape="desk" />
                    {aisles.has(seat.col) && <div className="w-5 shrink-0" />}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex justify-center pt-2">
        <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-background/30 px-4 py-2 text-xs text-muted-foreground">
          <DoorOpen className="h-4 w-4" />
          Entrance
        </div>
      </div>
      <LayoutLegend />
    </div>
  );
}

function LabLayout({ layout, selected, onToggle, maxSelectable }: RoomSeatMapProps) {
  const benchesPerRow = layout.benches_per_row ?? 4;
  const benches: string[][] = [];
  const seats = layout.seats;
  for (let i = 0; i < seats.length; i += 2) {
    benches.push(seats.slice(i, i + 2).map((s) => s.label));
  }

  return (
    <div className="space-y-5">
      <LayoutFront front={layout.front} />
      <div className="overflow-x-auto px-2">
        <div className="inline-flex min-w-full flex-col items-center gap-4">
          {Array.from({ length: Math.ceil(benches.length / benchesPerRow) }).map((_, rowIdx) => {
            const rowBenches = benches.slice(rowIdx * benchesPerRow, (rowIdx + 1) * benchesPerRow);
            return (
              <div key={rowIdx} className="flex flex-wrap justify-center gap-4">
                {rowBenches.map((bench, bIdx) => (
                  <div
                    key={`${rowIdx}-${bIdx}`}
                    className="flex items-center gap-1 rounded-xl border border-border/50 bg-background/20 p-2"
                  >
                    <span className="mr-1 text-[10px] text-muted-foreground">Bench</span>
                    {bench.map((label) => {
                      const seat = layout.seats.find((s) => s.label === label)!;
                      return (
                        <SeatButton
                          key={label}
                          seat={seat}
                          selected={selected}
                          onToggle={onToggle}
                          maxSelectable={maxSelectable}
                          shape="pc"
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <LayoutLegend />
    </div>
  );
}

function MeetingLayout({ layout, selected, onToggle, maxSelectable }: RoomSeatMapProps) {
  const byPrefix = (p: string) => layout.seats.filter((s) => s.label.startsWith(p));

  return (
    <div className="space-y-5">
      <LayoutFront front={layout.front} variant="wide" />
      <div className="mx-auto max-w-md space-y-3 px-4">
        <div className="flex justify-center gap-2">
          {byPrefix("T").map((seat) => (
            <SeatButton key={seat.label} seat={seat} selected={selected} onToggle={onToggle} maxSelectable={maxSelectable} shape="chair" />
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-2">
            {byPrefix("L").map((seat) => (
              <SeatButton key={seat.label} seat={seat} selected={selected} onToggle={onToggle} maxSelectable={maxSelectable} shape="chair" />
            ))}
          </div>
          <div className="flex min-h-[100px] min-w-[140px] flex-1 items-center justify-center rounded-xl border-2 border-dashed border-border/60 bg-muted/20 text-xs text-muted-foreground">
            Conference Table
          </div>
          <div className="flex flex-col gap-2">
            {byPrefix("R").map((seat) => (
              <SeatButton key={seat.label} seat={seat} selected={selected} onToggle={onToggle} maxSelectable={maxSelectable} shape="chair" />
            ))}
          </div>
        </div>
        <div className="flex justify-center gap-2">
          {byPrefix("B").map((seat) => (
            <SeatButton key={seat.label} seat={seat} selected={selected} onToggle={onToggle} maxSelectable={maxSelectable} shape="chair" />
          ))}
        </div>
      </div>
      <LayoutLegend />
    </div>
  );
}

function DiscussionLayout({ layout, selected, onToggle, maxSelectable }: RoomSeatMapProps) {
  const seats = layout.seats;
  const n = seats.length;
  const radius = Math.max(120, n * 14);

  return (
    <div className="space-y-5">
      <LayoutFront front={layout.front} />
      <div className="relative mx-auto" style={{ width: radius * 2 + 80, height: radius * 2 + 80 }}>
        <div className="absolute left-1/2 top-1/2 flex h-16 w-24 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-dashed border-border/60 bg-muted/20 text-[10px] text-muted-foreground">
          Round Table
        </div>
        {seats.map((seat, i) => {
          const angle = (2 * Math.PI * i) / n - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          return (
            <div
              key={seat.label}
              className="absolute left-1/2 top-1/2"
              style={{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))` }}
            >
              <SeatButton seat={seat} selected={selected} onToggle={onToggle} maxSelectable={maxSelectable} shape="chair" />
            </div>
          );
        })}
      </div>
      <LayoutLegend />
    </div>
  );
}

function AuditoriumLayout({ layout, selected, onToggle, maxSelectable }: RoomSeatMapProps) {
  const rows = [...new Set(layout.seats.map((s) => s.row))].sort();
  const aisles = new Set(layout.aisles ?? []);
  const maxCols = Math.max(...layout.seats.map((s) => s.col), 1);

  return (
    <div className="space-y-5">
      <LayoutFront front={layout.front} variant="stage" />
      <div className="overflow-x-auto px-2">
        <div className="inline-flex min-w-full flex-col items-center gap-2">
          {rows.map((row, rowIdx) => {
            const rowSeats = layout.seats.filter((s) => s.row === row).sort((a, b) => a.col - b.col);
            const rowCols = rowSeats.length;
            const pad = (maxCols - rowCols) * 18;
            return (
              <div key={row} className="flex items-center gap-1.5" style={{ paddingLeft: pad / 2, paddingRight: pad / 2 }}>
                <span className="w-6 shrink-0 text-center text-xs font-semibold text-muted-foreground">{row}</span>
                {rowSeats.map((seat) => (
                  <div key={seat.label} className="flex items-center gap-1.5">
                    <SeatButton seat={seat} selected={selected} onToggle={onToggle} maxSelectable={maxSelectable} />
                    {aisles.has(seat.col) && <div className="w-5 shrink-0" />}
                  </div>
                ))}
                {rowIdx > 0 && rowIdx % 2 === 0 && (
                  <span className="ml-2 text-[9px] uppercase tracking-wider text-muted-foreground/60">tier</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <LayoutLegend />
    </div>
  );
}

export function RoomSeatMap(props: RoomSeatMapProps) {
  const template = props.layout.template ?? "classroom_rows";

  switch (template) {
    case "lab_benches":
      return <LabLayout {...props} />;
    case "meeting_table":
      return <MeetingLayout {...props} />;
    case "discussion_circle":
      return <DiscussionLayout {...props} />;
    case "auditorium_tiered":
      return <AuditoriumLayout {...props} />;
    case "classroom_rows":
    default:
      return <ClassroomLayout {...props} />;
  }
}
