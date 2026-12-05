import { User } from "../entities/User";
import { VacationRequest, VacationStatus } from "../entities/VacationRequest";
import { getDataSource } from "../config/dataSource";
import { AppError } from "../http/errors";
import { getTodayYmd, isValidYmd } from "../utils/dates";

export type CreateVacationInput = {
  startDate: string;
  endDate: string;
  reason?: string | null;
};

export type UpdateVacationInput = {
  startDate?: string;
  endDate?: string;
  reason?: string | null;
};

export type ListVacationsQuery = {
  status?: VacationStatus;
  userId?: string;
  page?: number;
  limit?: number;
};

export type VacationUserSummary = {
  id: string;
  name: string;
};

export type VacationDto = {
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
  items: VacationDto[];
  total: number;
  page: number;
  totalPages: number;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BLOCKING_STATUSES: VacationStatus[] = ["PENDING", "APPROVED"];
const ALL_STATUSES: VacationStatus[] = ["PENDING", "APPROVED", "REJECTED"];

function assertUuid(id: string, field = "id"): string {
  if (!UUID_PATTERN.test(id)) {
    throw new AppError(400, `Invalid ${field}`);
  }
  return id;
}

function assertYmd(value: string, field: string): string {
  if (!isValidYmd(value)) {
    throw new AppError(400, `Invalid ${field}: expected YYYY-MM-DD`);
  }
  return value;
}

function normalizeReason(reason: string | null | undefined): string | null {
  if (reason == null) {
    return null;
  }
  const trimmed = reason.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeComment(comment: string | null | undefined): string | null {
  if (comment == null) {
    return null;
  }
  const trimmed = comment.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toDto(request: VacationRequest): VacationDto {
  return {
    id: request.id,
    userId: request.userId,
    startDate: request.startDate,
    endDate: request.endDate,
    reason: request.reason,
    status: request.status,
    validatorComment: request.validatorComment,
    reviewedById: request.reviewedById,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
    user: {
      id: request.user.id,
      name: request.user.name,
    },
  };
}

function assertDateRange(startDate: string, endDate: string): void {
  if (endDate < startDate) {
    throw new AppError(400, "endDate must be on or after startDate");
  }
}

function assertNotInPast(startDate: string): void {
  if (startDate < getTodayYmd()) {
    throw new AppError(400, "startDate cannot be in the past");
  }
}

function assertValidator(actor: User): void {
  if (actor.role !== "VALIDATOR") {
    throw new AppError(403, "Only validators can approve or reject requests");
  }
}

function assertOwner(actor: User, request: VacationRequest): void {
  if (request.userId !== actor.id) {
    throw new AppError(403, "You can only modify your own requests");
  }
}

function assertPending(request: VacationRequest, action: "edited" | "cancelled" | "approved" | "rejected"): void {
  if (request.status !== "PENDING") {
    throw new AppError(409, `Only pending requests can be ${action}`);
  }
}

async function requestRepo() {
  return (await getDataSource()).getRepository(VacationRequest);
}

async function loadRequest(id: string): Promise<VacationRequest> {
  const request = await (await requestRepo()).findOne({
    where: { id },
    relations: { user: true },
  });
  if (!request) {
    throw new AppError(404, "Vacation request not found");
  }
  return request;
}

async function assertNoOverlap(
  userId: string,
  startDate: string,
  endDate: string,
  excludeId?: string,
): Promise<void> {
  const qb = (await requestRepo())
    .createQueryBuilder("request")
    .where("request.userId = :userId", { userId })
    .andWhere("request.status IN (:...statuses)", { statuses: BLOCKING_STATUSES })
    .andWhere("request.startDate <= :endDate", { endDate })
    .andWhere("request.endDate >= :startDate", { startDate });

  if (excludeId) {
    qb.andWhere("request.id != :excludeId", { excludeId });
  }

  const overlap = await qb.getOne();
  if (overlap) {
    throw new AppError(409, "This vacation overlaps an existing pending or approved request");
  }
}

export class VacationService {
  async createRequest(actor: User, input: CreateVacationInput): Promise<VacationDto> {
    const startDate = assertYmd(input.startDate, "startDate");
    const endDate = assertYmd(input.endDate, "endDate");
    assertDateRange(startDate, endDate);
    assertNotInPast(startDate);
    await assertNoOverlap(actor.id, startDate, endDate);

    const repo = await requestRepo();
    const saved = await repo.save(
      repo.create({
        userId: actor.id,
        startDate,
        endDate,
        reason: normalizeReason(input.reason),
        status: "PENDING",
        validatorComment: null,
        reviewedById: null,
      }),
    );

    return toDto(await loadRequest(saved.id));
  }

  async listMine(actor: User): Promise<VacationDto[]> {
    const rows = await (await requestRepo()).find({
      where: { userId: actor.id },
      relations: { user: true },
      order: { startDate: "DESC" },
    });
    return rows.map(toDto);
  }

  async listAll(actor: User, query: ListVacationsQuery = {}): Promise<PaginatedVacations> {
    if (actor.role !== "VALIDATOR") {
      throw new AppError(403, "Only validators can list all vacation requests");
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    if (!Number.isInteger(page) || page < 1) {
      throw new AppError(400, "page must be an integer >= 1");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new AppError(400, "limit must be an integer between 1 and 100");
    }

    const where: { status?: VacationStatus; userId?: string } = {};
    if (query.status) {
      if (!ALL_STATUSES.includes(query.status)) {
        throw new AppError(400, "Invalid status filter");
      }
      where.status = query.status;
    }
    if (query.userId) {
      where.userId = assertUuid(query.userId, "userId");
    }

    const [rows, total] = await (await requestRepo()).findAndCount({
      where,
      relations: { user: true },
      order: { startDate: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: rows.map(toDto),
      total,
      page,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  }

  async updateRequest(actor: User, id: string, input: UpdateVacationInput): Promise<VacationDto> {
    assertUuid(id);
    const request = await loadRequest(id);
    assertOwner(actor, request);
    assertPending(request, "edited");

    if (input.startDate === undefined && input.endDate === undefined && input.reason === undefined) {
      throw new AppError(400, "No fields to update");
    }

    const startDate =
      input.startDate === undefined ? request.startDate : assertYmd(input.startDate, "startDate");
    const endDate = input.endDate === undefined ? request.endDate : assertYmd(input.endDate, "endDate");
    assertDateRange(startDate, endDate);
    assertNotInPast(startDate);
    await assertNoOverlap(request.userId, startDate, endDate, request.id);

    request.startDate = startDate;
    request.endDate = endDate;
    if (input.reason !== undefined) {
      request.reason = normalizeReason(input.reason);
    }

    await (await requestRepo()).save(request);
    return toDto(await loadRequest(request.id));
  }

  async deleteRequest(actor: User, id: string): Promise<void> {
    assertUuid(id);
    const request = await loadRequest(id);
    assertOwner(actor, request);
    assertPending(request, "cancelled");
    await (await requestRepo()).delete({ id: request.id });
  }

  async approveRequest(actor: User, id: string, comment?: string | null): Promise<VacationDto> {
    assertValidator(actor);
    assertUuid(id);
    const request = await loadRequest(id);
    assertPending(request, "approved");

    request.status = "APPROVED";
    request.validatorComment = normalizeComment(comment);
    request.reviewedById = actor.id;
    await (await requestRepo()).save(request);
    return toDto(await loadRequest(request.id));
  }

  async rejectRequest(actor: User, id: string, comment?: string | null): Promise<VacationDto> {
    assertValidator(actor);
    const normalized = normalizeComment(comment);
    if (!normalized) {
      throw new AppError(400, "A comment is required to reject a request");
    }

    assertUuid(id);
    const request = await loadRequest(id);
    assertPending(request, "rejected");

    request.status = "REJECTED";
    request.validatorComment = normalized;
    request.reviewedById = actor.id;
    await (await requestRepo()).save(request);
    return toDto(await loadRequest(request.id));
  }

  async listCalendar(from: string, to: string): Promise<VacationDto[]> {
    const start = assertYmd(from, "from");
    const end = assertYmd(to, "to");
    if (end < start) {
      throw new AppError(400, "to must be on or after from");
    }

    const rows = await (await requestRepo())
      .createQueryBuilder("request")
      .innerJoinAndSelect("request.user", "user")
      .where("request.status IN (:...statuses)", { statuses: BLOCKING_STATUSES })
      .andWhere("request.startDate <= :to", { to: end })
      .andWhere("request.endDate >= :from", { from: start })
      .orderBy("request.startDate", "ASC")
      .addOrderBy("user.name", "ASC")
      .getMany();

    return rows.map(toDto);
  }
}

export const vacationService = new VacationService();
