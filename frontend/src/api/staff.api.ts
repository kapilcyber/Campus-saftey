import { api } from "@/lib/axios";
import type { Staff } from "@/types/api.types";

export const listStaff = () => api.get<Staff[]>("/staff").then((r) => r.data);
export const createStaff = (body: Partial<Staff>) =>
  api.post<Staff>("/staff", body).then((r) => r.data);
export const enrollStaffFace = (id: string, file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  return api.post(`/staff/${id}/enroll-face`, fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
