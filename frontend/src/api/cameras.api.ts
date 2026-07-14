import { api } from "@/lib/axios";
import type { Camera, Zone } from "@/types/api.types";

export interface IngestStatus {
  ingest: boolean;
  running: boolean;
  active_streams: string[];
  stream_count: number;
  detection: boolean;
  face: boolean;
  alerts: boolean;
  pipeline_running: boolean;
}

export const listCameras = () => api.get<Camera[]>("/cameras").then((r) => r.data);
export const createCamera = (body: unknown) => api.post<Camera>("/cameras", body).then((r) => r.data);
export const cameraStatus = (id: string) => api.get(`/cameras/${id}/status`).then((r) => r.data);
export const listZones = () => api.get<Zone[]>("/zones").then((r) => r.data);
export const ingestStatus = () => api.get<IngestStatus>("/cameras/ingest/status").then((r) => r.data);
export const ingestStart = () => api.post<IngestStatus>("/cameras/ingest/start").then((r) => r.data);
export const ingestStop = () => api.post<IngestStatus>("/cameras/ingest/stop").then((r) => r.data);
