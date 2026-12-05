import { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { requireAuth, requireRole } from "../auth/guards";
import { jsonResponse, parseJsonBody, parseJsonBodyOptional, getPathParam, getQueryParam } from "../http/json";
import { AppError } from "../http/errors";
import { VacationStatus } from "../entities/VacationRequest";
import {
  vacationService,
  CreateVacationInput,
  UpdateVacationInput,
} from "../services/vacationService";
import { HandlerFn, InputParserFn } from "./types";

type IdInput = { id: string };

function parsePositiveInt(value: string | undefined, field: string): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!/^\d+$/.test(value)) {
    throw new AppError(400, `${field} must be an integer`);
  }
  return Number.parseInt(value, 10);
}

function readCreateBody(event: CommonEvent): CreateVacationInput {
  const body = parseJsonBody<Partial<CreateVacationInput>>(event);
  if (typeof body.startDate !== "string" || typeof body.endDate !== "string") {
    throw new AppError(400, "startDate and endDate are required");
  }
  return {
    startDate: body.startDate,
    endDate: body.endDate,
    reason: body.reason,
  };
}

function readUpdateBody(event: CommonEvent): UpdateVacationInput {
  const body = parseJsonBody<Partial<UpdateVacationInput>>(event);
  const input: UpdateVacationInput = {};
  if (body.startDate !== undefined) {
    if (typeof body.startDate !== "string") {
      throw new AppError(400, "startDate must be a string");
    }
    input.startDate = body.startDate;
  }
  if (body.endDate !== undefined) {
    if (typeof body.endDate !== "string") {
      throw new AppError(400, "endDate must be a string");
    }
    input.endDate = body.endDate;
  }
  if (body.reason !== undefined) {
    if (body.reason !== null && typeof body.reason !== "string") {
      throw new AppError(400, "reason must be a string or null");
    }
    input.reason = body.reason;
  }
  return input;
}

export const parseCreateInput: InputParserFn = (event) => readCreateBody(event);

export const parseUpdateInput: InputParserFn = (event) => ({
  id: getPathParam(event, "id"),
  ...readUpdateBody(event),
});

export const parseIdInput: InputParserFn = (event) => ({
  id: getPathParam(event, "id"),
});

export const parseApproveInput: InputParserFn = (event) => {
  const body = parseJsonBodyOptional<{ comment?: string | null }>(event) ?? {};
  if (body.comment !== undefined && body.comment !== null && typeof body.comment !== "string") {
    throw new AppError(400, "comment must be a string");
  }
  return {
    id: getPathParam(event, "id"),
    comment: body.comment,
  };
};

export const parseRejectInput: InputParserFn = (event) => {
  const body = parseJsonBodyOptional<{ comment?: string | null }>(event) ?? {};
  return {
    id: getPathParam(event, "id"),
    comment: body.comment,
  };
};

export const parseListQuery: InputParserFn = (event) => {
  const status = getQueryParam(event, "status") as VacationStatus | undefined;
  return {
    status,
    userId: getQueryParam(event, "userId"),
    page: parsePositiveInt(getQueryParam(event, "page"), "page"),
    limit: parsePositiveInt(getQueryParam(event, "limit"), "limit"),
  };
};

export const parseCalendarQuery: InputParserFn = (event) => {
  const from = getQueryParam(event, "from");
  const to = getQueryParam(event, "to");
  if (!from || !to) {
    throw new AppError(400, "from and to query parameters are required");
  }
  return { from, to };
};

export const parseExportQuery: InputParserFn = (event) => {
  const status = getQueryParam(event, "status") as VacationStatus | undefined;
  return {
    status,
    userId: getQueryParam(event, "userId"),
  };
};

export const createVacationHandler: HandlerFn = async (input, event) => {
  const user = await requireAuth(event);
  const created = await vacationService.createRequest(user, input as CreateVacationInput);
  return jsonResponse(201, created);
};

export const listMineHandler: HandlerFn = async (_input, event) => {
  const user = await requireAuth(event);
  return vacationService.listMine(user);
};

export const listAllHandler: HandlerFn = async (input, event) => {
  const user = requireRole(await requireAuth(event), "VALIDATOR");
  return vacationService.listAll(user, input as { status?: VacationStatus; userId?: string; page?: number; limit?: number });
};

export const updateVacationHandler: HandlerFn = async (input, event) => {
  const user = await requireAuth(event);
  const { id, ...patch } = input as IdInput & UpdateVacationInput;
  return vacationService.updateRequest(user, id, patch);
};

export const deleteVacationHandler: HandlerFn = async (input, event) => {
  const user = await requireAuth(event);
  await vacationService.deleteRequest(user, (input as IdInput).id);
  return jsonResponse(204, { deleted: true });
};

export const approveVacationHandler: HandlerFn = async (input, event) => {
  const user = requireRole(await requireAuth(event), "VALIDATOR");
  const { id, comment } = input as IdInput & { comment?: string | null };
  return vacationService.approveRequest(user, id, comment);
};

export const rejectVacationHandler: HandlerFn = async (input, event) => {
  const user = requireRole(await requireAuth(event), "VALIDATOR");
  const { id, comment } = input as IdInput & { comment?: string | null };
  return vacationService.rejectRequest(user, id, comment);
};

export const listCalendarHandler: HandlerFn = async (input, event) => {
  await requireAuth(event);
  const { from, to } = input as { from: string; to: string };
  return vacationService.listCalendar(from, to);
};

export const getBalanceHandler: HandlerFn = async (_input, event) => {
  const user = await requireAuth(event);
  return vacationService.getBalance(user);
};

export const getActivityHandler: HandlerFn = async (input, event) => {
  await requireAuth(event);
  return vacationService.getActivity((input as IdInput).id);
};

export const exportCsvHandler: HandlerFn = async (input, event) => {
  const user = requireRole(await requireAuth(event), "VALIDATOR");
  return vacationService.exportCsv(user, input as { status?: VacationStatus; userId?: string });
};

export const exportCalendarIcsHandler: HandlerFn = async (input, event) => {
  await requireAuth(event);
  const { from, to } = input as { from: string; to: string };
  return vacationService.exportCalendarIcs(from, to);
};

export const exportRequestIcsHandler: HandlerFn = async (input, event) => {
  await requireAuth(event);
  return vacationService.exportRequestIcs((input as IdInput).id);
};
