import { api } from "@/lib/axios";
import type { Room, RoomLayout, Meeting } from "@/types/api.types";

export const listRooms = (params?: { category?: string; status?: string }) =>
  api.get<Room[]>("/rooms", { params }).then((r) => r.data);

export const getRoom = (id: string) =>
  api.get<Room>(`/rooms/${id}`).then((r) => r.data);

export const getRoomLayout = (id: string, params: { date: string; start_time: string; end_time: string }) =>
  api.get<RoomLayout>(`/rooms/${id}/layout`, { params }).then((r) => r.data);

export const createRoom = (body: Partial<Room>) =>
  api.post<Room>("/rooms", body).then((r) => r.data);

export const updateRoom = (id: string, body: Partial<Room>) =>
  api.put<Room>(`/rooms/${id}`, body).then((r) => r.data);

export const assignCameraToRoom = (roomId: string, camera_id: string) =>
  api.post(`/rooms/${roomId}/cameras`, { camera_id }).then((r) => r.data);

export const listMeetings = (status?: string) =>
  api.get<Meeting[]>("/meetings", { params: { status } }).then((r) => r.data);

export const createMeeting = (body: Record<string, unknown>) =>
  api.post<Meeting>("/meetings", body).then((r) => r.data);

export const updateMeetingStatus = (id: string, status: string) =>
  api.put(`/meetings/${id}/status`, null, { params: { status } }).then((r) => r.data);
