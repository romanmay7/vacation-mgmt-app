export type UserRole = "REQUESTER" | "VALIDATOR";
export type VacationStatus = "PENDING" | "APPROVED" | "REJECTED";

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  annualAllowanceDays: number;
  createdAt: string;
};

export type LoginResponse = {
  token: string;
  user: PublicUser;
};

export type VacationUserSummary = {
  id: string;
  name: string;
};

export type Vacation = {
  id: string;
  userId: string;
  startDate: string;
  endDate: string;
  reason: string | null;
  status: VacationStatus;
  validatorComment: string | null;
  reviewedById: string | null;
  createdAt: string;
  updatedAt: string;
  user: VacationUserSummary;
};

export type PaginatedVacations = {
  items: Vacation[];
  total: number;
  page: number;
  totalPages: number;
};
