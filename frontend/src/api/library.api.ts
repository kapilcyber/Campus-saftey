import { api } from "@/lib/axios";
import type { LibraryVisit } from "@/types/api.types";

export const listLibraryVisits = () =>
  api.get<LibraryVisit[]>("/library/visits").then((r) => r.data);

export const libraryOccupancy = () =>
  api.get<{ current_count: number; max_occupancy: number; zone_name?: string }>("/library/occupancy").then((r) => r.data);

export const libraryAnalytics = () =>
  api.get<{ total_visits_today: number; current_occupancy: number; peak_hour?: string; avg_duration_minutes?: number }>("/library/analytics").then((r) => r.data);
