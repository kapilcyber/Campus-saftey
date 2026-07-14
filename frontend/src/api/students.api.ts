import { api } from "@/lib/axios";
import type { Student } from "@/types/api.types";

export const listStudents = () => api.get<Student[]>("/students").then((r) => r.data);
export const createStudent = (body: Partial<Student>) =>
  api.post<Student>("/students", body).then((r) => r.data);
export const deleteStudent = (id: string) => api.delete(`/students/${id}`);
export const enrollFace = (id: string, file: File, angle = "front") => {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("angle", angle);
  return api.post(`/students/${id}/enroll-face`, fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
