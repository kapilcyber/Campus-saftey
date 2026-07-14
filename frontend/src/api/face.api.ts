import { api } from "@/lib/axios";
import type { AttendanceEvent } from "@/types/api.types";

export const faceVerificationQueue = (status = "pending") =>
  api.get<AttendanceEvent[]>("/face/verifications", { params: { status } }).then((r) => r.data);

export const confirmVerification = (eventId: string) =>
  api.put<AttendanceEvent>(`/face/verifications/${eventId}/confirm`).then((r) => r.data);

export const rejectVerification = (eventId: string) =>
  api.put<AttendanceEvent>(`/face/verifications/${eventId}/reject`).then((r) => r.data);
