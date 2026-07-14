import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { createMeeting, listMeetings, listRooms, updateMeetingStatus } from "@/api/rooms.api";

export function MeetingsPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", purpose: "", department: "", room_id: "", date: "", start_time: "09:00", end_time: "10:00" });

  const meetings = useQuery({ queryKey: ["meetings"], queryFn: () => listMeetings() });
  const rooms = useQuery({ queryKey: ["rooms"], queryFn: () => listRooms() });

  const create = useMutation({
    mutationFn: () => createMeeting(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["meetings"] }); setShowForm(false); },
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateMeetingStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["meetings"] }),
  });

  if (meetings.isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader title="Meetings" description="Schedule and manage campus meetings" actions={<Button onClick={() => setShowForm(!showForm)}>New Meeting</Button>} />
      {showForm && (
        <GlassCard className="grid gap-3 sm:grid-cols-2">
          <div><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><Label>Purpose</Label><Input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></div>
          <div><Label>Department</Label><Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
          <div><Label>Room</Label>
            <select className="h-10 w-full rounded-md border border-input bg-background/50 px-3 text-sm" value={form.room_id} onChange={(e) => setForm({ ...form, room_id: e.target.value })}>
              <option value="">Select room</option>
              {(rooms.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div><Label>Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div><Label>Start</Label><Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></div>
          <div><Label>End</Label><Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></div>
          <Button onClick={() => create.mutate()} className="self-end">Schedule</Button>
        </GlassCard>
      )}
      <div className="space-y-3">
        {(meetings.data ?? []).map((m) => (
          <GlassCard key={m.id} className="flex items-center justify-between">
            <div>
              <h3 className="font-medium">{m.title}</h3>
              <p className="text-sm text-muted-foreground">
                {m.purpose} · {format(new Date(m.date), "PP")} {m.start_time}-{m.end_time}
                {m.seat_labels && m.seat_labels.length > 0 && ` · Seats: ${m.seat_labels.join(", ")}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="medium">{m.status}</Badge>
              {m.status === "scheduled" && <Button size="sm" onClick={() => setStatus.mutate({ id: m.id, status: "ongoing" })}>Start</Button>}
              {m.status === "ongoing" && <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: m.id, status: "completed" })}>End</Button>}
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
