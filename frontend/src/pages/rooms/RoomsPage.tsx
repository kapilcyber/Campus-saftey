import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { LayoutGrid } from "lucide-react";
import { PageHeader } from "@/layouts/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { createRoom, listRooms } from "@/api/rooms.api";

const CATEGORIES = [
  "classroom", "meeting_room", "conference_hall", "assembly_hall", "seminar_hall",
  "auditorium", "computer_lab", "library_discussion", "faculty_meeting", "admin_meeting",
];

export function RoomsPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", category: "classroom", building: "", floor: "", capacity: "30" });

  const { data, isLoading } = useQuery({ queryKey: ["rooms"], queryFn: () => listRooms() });

  const create = useMutation({
    mutationFn: () => createRoom({ ...form, capacity: Number(form.capacity) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rooms"] }); setShowForm(false); },
  });

  if (isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader title="Rooms" description="Campus room inventory and status" actions={<Button onClick={() => setShowForm(!showForm)}>Add Room</Button>} />
      {showForm && (
        <GlassCard className="grid gap-3 sm:grid-cols-2">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Category</Label>
            <select className="h-10 w-full rounded-md border border-input bg-background/50 px-3 text-sm" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
            </select>
          </div>
          <div><Label>Building</Label><Input value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} /></div>
          <div><Label>Floor</Label><Input value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} /></div>
          <div><Label>Capacity</Label><Input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
          <Button onClick={() => create.mutate()} className="self-end">Save</Button>
        </GlassCard>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data ?? []).map((room) => (
          <GlassCard key={room.id} className="flex flex-col">
            <div className="flex items-start justify-between">
              <h3 className="font-semibold">{room.name}</h3>
              <Badge variant={room.status === "available" ? "low" : room.status === "occupied" ? "high" : "medium"}>{room.status}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{room.category.replace(/_/g, " ")}</p>
            <p className="text-xs text-muted-foreground">{room.building} · Floor {room.floor} · Cap {room.capacity}</p>
            <Button asChild className="mt-4 w-full" variant="outline">
              <Link to={`/rooms/${room.id}/book`}>
                <LayoutGrid className="mr-2 h-4 w-4" />
                View campus layout
              </Link>
            </Button>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
