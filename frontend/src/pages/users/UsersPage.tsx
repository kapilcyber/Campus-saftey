import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/layouts/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/glass/GlassCard";
import { LoadingSkeleton } from "@/components/feedback/LoadingSkeleton";
import { createStudent, deleteStudent, enrollFace, listStudents } from "@/api/students.api";
import { createStaff, enrollStaffFace, listStaff } from "@/api/staff.api";
import { useUiStore } from "@/stores/uiStore";
import { mockStaff, mockStudents, withDemoFallback } from "@/mocks/mockData";

export function UsersPage() {
  const qc = useQueryClient();
  const demoMode = useUiStore((s) => s.demoMode);
  const students = useQuery({ queryKey: ["students"], queryFn: listStudents });
  const staff = useQuery({ queryKey: ["staff"], queryFn: listStaff });
  const [studentForm, setStudentForm] = useState({ roll_number: "", full_name: "", department: "" });
  const [staffForm, setStaffForm] = useState({ employee_id: "", full_name: "", department: "" });

  const studentRows = withDemoFallback(students.data ?? [], mockStudents, demoMode);
  const staffRows = withDemoFallback(staff.data ?? [], mockStaff, demoMode);

  const addStudent = useMutation({
    mutationFn: () => createStudent(studentForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["students"] });
      setStudentForm({ roll_number: "", full_name: "", department: "" });
    },
  });

  const addStaff = useMutation({
    mutationFn: () => createStaff(staffForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff"] });
      setStaffForm({ employee_id: "", full_name: "", department: "" });
    },
  });

  const onEnrollStudent = (id: string, file: File, angle = "front") => {
    if (!demoMode) enrollFace(id, file, angle).then(() => qc.invalidateQueries({ queryKey: ["students"] }));
  };

  const onEnrollStaff = (id: string, file: File) => {
    if (!demoMode) enrollStaffFace(id, file).then(() => qc.invalidateQueries({ queryKey: ["staff"] }));
  };

  if (students.isLoading && !demoMode) return <LoadingSkeleton />;

  return (
    <div>
      <PageHeader title="User Management" description="Students and staff enrollment" />
      <Tabs defaultValue="students">
        <TabsList>
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
        </TabsList>
        <TabsContent value="students">
          <GlassCard className="mb-4 grid gap-3 sm:grid-cols-4">
            <div><Label>Roll #</Label><Input value={studentForm.roll_number} onChange={(e) => setStudentForm({ ...studentForm, roll_number: e.target.value })} /></div>
            <div><Label>Name</Label><Input value={studentForm.full_name} onChange={(e) => setStudentForm({ ...studentForm, full_name: e.target.value })} /></div>
            <div><Label>Dept</Label><Input value={studentForm.department} onChange={(e) => setStudentForm({ ...studentForm, department: e.target.value })} /></div>
            <div className="flex items-end"><Button onClick={() => addStudent.mutate()} disabled={demoMode}>Add</Button></div>
          </GlassCard>
          <GlassCard className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-muted-foreground">
                  <th className="p-4">Roll</th>
                  <th className="p-4">Name</th>
                  <th className="p-4">Dept</th>
                  <th className="p-4">Face</th>
                  <th className="p-4" />
                </tr>
              </thead>
              <tbody>
                {studentRows.map((s) => (
                  <tr key={s.id} className="border-b border-border/30">
                    <td className="p-4">{s.roll_number}</td>
                    <td className="p-4">{s.full_name}</td>
                    <td className="p-4">{s.department}</td>
                    <td className="p-4 space-y-1">
                      <Input type="file" accept="image/*" className="max-w-[160px]" onChange={(e) => e.target.files?.[0] && onEnrollStudent(s.id, e.target.files[0], "front")} />
                      <Input type="file" accept="image/*" className="max-w-[160px]" onChange={(e) => e.target.files?.[0] && onEnrollStudent(s.id, e.target.files[0], "side_left")} />
                    </td>
                    <td className="p-4">
                      <Button size="sm" variant="destructive" onClick={() => !demoMode && deleteStudent(s.id).then(() => qc.invalidateQueries({ queryKey: ["students"] }))}>
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCard>
        </TabsContent>
        <TabsContent value="staff">
          <GlassCard className="mb-4 grid gap-3 sm:grid-cols-4">
            <div><Label>Employee ID</Label><Input value={staffForm.employee_id} onChange={(e) => setStaffForm({ ...staffForm, employee_id: e.target.value })} /></div>
            <div><Label>Name</Label><Input value={staffForm.full_name} onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })} /></div>
            <div><Label>Dept</Label><Input value={staffForm.department} onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })} /></div>
            <div className="flex items-end"><Button onClick={() => addStaff.mutate()} disabled={demoMode}>Add</Button></div>
          </GlassCard>
          <GlassCard className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 text-left text-muted-foreground">
                  <th className="p-4">ID</th>
                  <th className="p-4">Name</th>
                  <th className="p-4">Dept</th>
                  <th className="p-4">Face</th>
                </tr>
              </thead>
              <tbody>
                {staffRows.map((s) => (
                  <tr key={s.id} className="border-b border-border/30">
                    <td className="p-4">{s.employee_id}</td>
                    <td className="p-4">{s.full_name}</td>
                    <td className="p-4">{s.department}</td>
                    <td className="p-4">
                      <Input type="file" accept="image/*" className="max-w-[160px]" onChange={(e) => e.target.files?.[0] && onEnrollStaff(s.id, e.target.files[0])} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </GlassCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
