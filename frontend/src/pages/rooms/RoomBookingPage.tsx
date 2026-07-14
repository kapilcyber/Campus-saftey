import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, Clock, ClipboardList } from "lucide-react";
import { format } from "date-fns";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { RoomSeatMap } from "@/components/rooms/RoomSeatMap";
import { createMeeting, getRoom, getRoomLayout } from "@/api/rooms.api";
import { cn } from "@/lib/utils";

const LAYOUT_HINTS: Record<string, string> = {
  classroom_rows: "Classroom — select desks facing the whiteboard",
  lab_benches: "Computer lab — select PC stations at each bench",
  meeting_table: "Meeting room — select chairs around the conference table",
  discussion_circle: "Discussion room — select seats around the round table",
  auditorium_tiered: "Auditorium — select seats facing the stage",
};

const SEAT_LABELS: Record<string, string> = {
  classroom_rows: "desks",
  lab_benches: "stations",
  meeting_table: "chairs",
  discussion_circle: "seats",
  auditorium_tiered: "seats",
};

export function RoomBookingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const today = format(new Date(), "yyyy-MM-dd");
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [selected, setSelected] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [purpose, setPurpose] = useState("");
  const [department, setDepartment] = useState("");

  const room = useQuery({ queryKey: ["room", id], queryFn: () => getRoom(id!), enabled: !!id });
  const layout = useQuery({
    queryKey: ["room-layout", id, date, startTime, endTime],
    queryFn: () => getRoomLayout(id!, { date, start_time: startTime, end_time: endTime }),
    enabled: !!id && !!date,
  });

  const book = useMutation({
    mutationFn: () =>
      createMeeting({
        title,
        purpose,
        department,
        room_id: id,
        date,
        start_time: startTime,
        end_time: endTime,
        seat_labels: selected,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["meetings"] });
      qc.invalidateQueries({ queryKey: ["rooms"] });
      navigate("/meetings");
    },
  });

  const toggleSeat = (label: string) => {
    setSelected((prev) =>
      prev.includes(label) ? prev.filter((s) => s !== label) : [...prev, label]
    );
  };

  const sortedSelected = useMemo(() => [...selected].sort(), [selected]);
  const template = layout.data?.template ?? "classroom_rows";
  const seatWord = SEAT_LABELS[template] ?? "seats";

  if (!id) return null;
  if (room.isLoading) return <LoadingSkeleton rows={10} />;
  if (!room.data) return <p className="text-muted-foreground">Room not found</p>;

  const r = room.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={r.name}
        description={`${r.category.replace(/_/g, " ")} · ${r.building ?? "—"} · Floor ${r.floor ?? "—"} · Capacity ${r.capacity}`}
        actions={
          <Button variant="outline" asChild>
            <Link to="/rooms">
              <ArrowLeft className="mr-2 h-4 w-4" />
              All rooms
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-12">
        <GlassCard className="xl:col-span-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Room layout</h2>
              <p className="text-sm text-muted-foreground">
                {LAYOUT_HINTS[template] ?? "Select available spots in this campus room"}
              </p>
            </div>
            <Badge variant={r.status === "available" ? "low" : "medium"}>{r.status}</Badge>
          </div>

          {layout.isLoading ? (
            <LoadingSkeleton rows={6} />
          ) : layout.data ? (
            <RoomSeatMap layout={layout.data} selected={selected} onToggle={toggleSeat} />
          ) : null}
        </GlassCard>

        <div className="space-y-4 xl:col-span-4">
          <GlassCard className="space-y-4">
            <h3 className="flex items-center gap-2 font-semibold">
              <Calendar className="h-4 w-4 text-primary" />
              Time slot
            </h3>
            <div className="space-y-3">
              <div>
                <Label>Date</Label>
                <Input type="date" value={date} min={today} onChange={(e) => { setDate(e.target.value); setSelected([]); }} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Start</Label>
                  <Input type="time" value={startTime} onChange={(e) => { setStartTime(e.target.value); setSelected([]); }} />
                </div>
                <div>
                  <Label>End</Label>
                  <Input type="time" value={endTime} onChange={(e) => { setEndTime(e.target.value); setSelected([]); }} />
                </div>
              </div>
            </div>
            {layout.data && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                {layout.data.available_count} {seatWord} available · {layout.data.booked_count} booked
              </p>
            )}
          </GlassCard>

          <GlassCard className="space-y-4">
            <h3 className="flex items-center gap-2 font-semibold">
              <ClipboardList className="h-4 w-4 text-primary" />
              Reservation details
            </h3>
            <div className="space-y-3">
              <div>
                <Label>Title</Label>
                <Input placeholder="Session or meeting title" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div>
                <Label>Purpose</Label>
                <Input placeholder="Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
              </div>
              <div>
                <Label>Department</Label>
                <Input placeholder="Department" value={department} onChange={(e) => setDepartment(e.target.value)} />
              </div>
            </div>
          </GlassCard>

          <GlassCard className={cn("space-y-3", selected.length > 0 && "border-primary/30")}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Selected {seatWord}</span>
              <Badge variant="medium">{selected.length}</Badge>
            </div>
            {sortedSelected.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing selected yet — tap spots on the layout</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {sortedSelected.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSeat(s)}
                    className="rounded-md bg-primary/20 px-2 py-1 text-xs font-medium text-primary hover:bg-primary/30"
                  >
                    {s} ×
                  </button>
                ))}
              </div>
            )}
            <Button
              className="w-full"
              disabled={!title || selected.length === 0 || book.isPending}
              onClick={() => book.mutate()}
            >
              {book.isPending ? "Reserving…" : `Confirm reservation (${selected.length} ${seatWord})`}
            </Button>
            {book.isError && (
              <p className="text-xs text-destructive">
                {(book.error as { response?: { data?: { detail?: string } } })?.response?.data?.detail
                  ?? (book.error as Error)?.message
                  ?? "Reservation failed"}
              </p>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
