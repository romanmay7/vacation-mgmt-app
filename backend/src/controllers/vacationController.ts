import { requireAuth, requireRole } from "../auth/guards";
import { VacationStatus } from "../entities/VacationRequest";
import { HttpEvents } from "../eventBus";
import { AppError } from "../http/errors";
import { getPathParam, getQueryParam, parseJsonBody, parseJsonBodyOptional } from "../http/json";
import {
  CreateVacationInput,
  UpdateVacationInput,
  vacationService,
} from "../services/vacationService";
import { listen } from "./listen";

function parsePositiveInt(value: string | undefined, field: string): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!/^\d+$/.test(value)) {
    throw new AppError(400, `${field} must be an integer`);
  }
  return Number.parseInt(value, 10);
}

function readCreateBody(body: Partial<CreateVacationInput>): CreateVacationInput {
  if (typeof body.startDate !== "string" || typeof body.endDate !== "string") {
    throw new AppError(400, "startDate and endDate are required");
  }
  return {
    startDate: body.startDate,
    endDate: body.endDate,
    reason: body.reason,
  };
}

function readUpdateBody(body: Partial<UpdateVacationInput>): UpdateVacationInput {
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

export function registerVacationController(): void {
  listen(HttpEvents.VACATION_CREATE, async ({ request, reply }) => {
    const user = await requireAuth(request);
    const created = await vacationService.createRequest(
      user,
      readCreateBody(parseJsonBody<Partial<CreateVacationInput>>(request)),
    );
    reply(201, created);
  });

  listen(HttpEvents.VACATION_LIST_MINE, async ({ request, reply }) => {
    const user = await requireAuth(request);
    reply(200, await vacationService.listMine(user));
  });

  listen(HttpEvents.VACATION_BALANCE, async ({ request, reply }) => {
    const user = await requireAuth(request);
    reply(200, await vacationService.getBalance(user));
  });

  listen(HttpEvents.VACATION_LIST_ALL, async ({ request, reply }) => {
    const user = requireRole(await requireAuth(request), "VALIDATOR");
    reply(
      200,
      await vacationService.listAll(user, {
        status: getQueryParam(request, "status") as VacationStatus | undefined,
        userId: getQueryParam(request, "userId"),
        page: parsePositiveInt(getQueryParam(request, "page"), "page"),
        limit: parsePositiveInt(getQueryParam(request, "limit"), "limit"),
      }),
    );
  });

  listen(HttpEvents.VACATION_UPDATE, async ({ request, reply }) => {
    const user = await requireAuth(request);
    const updated = await vacationService.updateRequest(
      user,
      getPathParam(request, "id"),
      readUpdateBody(parseJsonBody<Partial<UpdateVacationInput>>(request)),
    );
    reply(200, updated);
  });

  listen(HttpEvents.VACATION_DELETE, async ({ request, reply }) => {
    const user = await requireAuth(request);
    await vacationService.deleteRequest(user, getPathParam(request, "id"));
    reply(204);
  });

  listen(HttpEvents.VACATION_APPROVE, async ({ request, reply }) => {
    const user = requireRole(await requireAuth(request), "VALIDATOR");
    const body = parseJsonBodyOptional<{ comment?: string | null }>(request) ?? {};
    if (body.comment !== undefined && body.comment !== null && typeof body.comment !== "string") {
      throw new AppError(400, "comment must be a string");
    }
    reply(200, await vacationService.approveRequest(user, getPathParam(request, "id"), body.comment));
  });

  listen(HttpEvents.VACATION_REJECT, async ({ request, reply }) => {
    const user = requireRole(await requireAuth(request), "VALIDATOR");
    const body = parseJsonBodyOptional<{ comment?: string | null }>(request) ?? {};
    reply(200, await vacationService.rejectRequest(user, getPathParam(request, "id"), body.comment));
  });

  listen(HttpEvents.VACATION_CALENDAR, async ({ request, reply }) => {
    await requireAuth(request);
    const from = getQueryParam(request, "from");
    const to = getQueryParam(request, "to");
    if (!from || !to) {
      throw new AppError(400, "from and to query parameters are required");
    }
    reply(200, await vacationService.listCalendar(from, to));
  });

  listen(HttpEvents.VACATION_ACTIVITY, async ({ request, reply }) => {
    await requireAuth(request);
    reply(200, await vacationService.getActivity(getPathParam(request, "id")));
  });

  listen(HttpEvents.VACATION_EXPORT_CSV, async ({ request, reply }) => {
    const user = requireRole(await requireAuth(request), "VALIDATOR");
    reply(
      200,
      await vacationService.exportCsv(user, {
        status: getQueryParam(request, "status") as VacationStatus | undefined,
        userId: getQueryParam(request, "userId"),
      }),
    );
  });

  listen(HttpEvents.VACATION_EXPORT_CALENDAR_ICS, async ({ request, reply }) => {
    await requireAuth(request);
    const from = getQueryParam(request, "from");
    const to = getQueryParam(request, "to");
    if (!from || !to) {
      throw new AppError(400, "from and to query parameters are required");
    }
    reply(200, await vacationService.exportCalendarIcs(from, to));
  });

  listen(HttpEvents.VACATION_EXPORT_REQUEST_ICS, async ({ request, reply }) => {
    await requireAuth(request);
    reply(200, await vacationService.exportRequestIcs(getPathParam(request, "id")));
  });
}
