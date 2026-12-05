import { api } from "./client";
import type {
  FileExport,
  LeaveBalance,
  PaginatedVacations,
  Vacation,
  VacationActivity,
  VacationStatus,
} from "@/types/api";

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

export async function getBalance(): Promise<LeaveBalance> {
  const { data } = await api.get<LeaveBalance>("/vacations/balance");
  return data;
}

export async function getActivity(id: string): Promise<VacationActivity[]> {
  const { data } = await api.get<VacationActivity[]>(`/vacations/${id}/activity`);
  return data;
}

export async function exportCsv(params: {
  status?: VacationStatus;
  userId?: string;
}): Promise<FileExport> {
  const { data } = await api.get<FileExport>("/vacations/export", { params });
  return data;
}

export async function exportCalendarIcs(from: string, to: string): Promise<FileExport> {
  const { data } = await api.get<FileExport>("/vacations/calendar.ics", { params: { from, to } });
  return data;
}

export async function exportRequestIcs(id: string): Promise<FileExport> {
  const { data } = await api.get<FileExport>(`/vacations/${id}/ics`);
  return data;
}
