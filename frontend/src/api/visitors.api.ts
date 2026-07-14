import { api } from "@/lib/axios";
import type { Visitor } from "@/types/api.types";

export const listActiveVisitors = () => api.get<Visitor[]>("/visitors/active").then((r) => r.data);
export const registerVisitor = (fd: FormData) =>
  api.post<Visitor>("/visitors/register", fd).then((r) => r.data);
export const checkinVisitorById = (id: string) =>
  api.post<Visitor>(`/visitors/${id}/checkin`).then((r) => r.data);
export const checkinVisitor = (fd: FormData) =>
  api.post<Visitor>("/visitors/checkin", fd, {
    headers: { "Content-Type": "multipart/form-data" },
  }).then((r) => r.data);
export const checkoutVisitor = (id: string) =>
  api.post(`/visitors/${id}/checkout`).then((r) => r.data);
