import { api } from "./client";
import type { PaginatedVacations, Vacation, VacationStatus } from "@/types/api";

export async function createVacation(input: {
  startDate: string;
  endDate: string;
  reason?: string | null;
}): Promise<Vacation> {
  const { data } = await api.post<Vacation>("/vacations", input);
  return data;
}

export async function listMine(): Promise<Vacation[]> {
  const { data } = await api.get<Vacation[]>("/vacations/mine");
  return data;
}

export async function updateVacation(
  id: string,
  input: { startDate?: string; endDate?: string; reason?: string | null },
): Promise<Vacation> {
  const { data } = await api.patch<Vacation>(`/vacations/${id}`, input);
  return data;
}

export async function deleteVacation(id: string): Promise<void> {
  await api.delete(`/vacations/${id}`);
}

export async function listAll(params: {
  status?: VacationStatus;
  userId?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedVacations> {
  const { data } = await api.get<PaginatedVacations>("/vacations", { params });
  return data;
}

export async function approveVacation(id: string, comment?: string): Promise<Vacation> {
  const { data } = await api.patch<Vacation>(`/vacations/${id}/approve`, comment ? { comment } : {});
  return data;
}

export async function rejectVacation(id: string, comment: string): Promise<Vacation> {
  const { data } = await api.patch<Vacation>(`/vacations/${id}/reject`, { comment });
  return data;
}

export async function listCalendar(from: string, to: string): Promise<Vacation[]> {
  const { data } = await api.get<Vacation[]>("/vacations/calendar", { params: { from, to } });
  return data;
}
