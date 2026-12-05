import { afterEach, describe, expect, it } from "vitest";
import { Context } from "commoneventframework";
import { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { handler } from "../index";
import { signAuthToken } from "../auth/jwt";
import { addDaysYmd, getTodayYmd } from "../utils/dates";
import { cleanupTestUsers, createTestUser, insertRequest } from "../test/fixtures";

const ctx = {
  functionName: "test",
  getRemainingTimeInMillis: () => 10_000,
} as Context;

function makeEvent(partial: Partial<CommonEvent> & Pick<CommonEvent, "path" | "method">): CommonEvent {
  return {
    body: null,
    pathParameters: {},
    queryStringParameters: {},
    headers: {},
    version: "commonEvent",
    ...partial,
  };
}

async function invoke(event: CommonEvent) {
  const response = await handler(event, ctx);
  return {
    statusCode: response.statusCode,
    body: response.body ? JSON.parse(response.body) : null,
  };
}

afterEach(async () => {
  await cleanupTestUsers();
});

describe("Vacation HTTP endpoints", () => {
  it("requires a bearer token to create a vacation", async () => {
    const result = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/vacations",
        body: JSON.stringify({
          startDate: addDaysYmd(getTodayYmd(), 10),
          endDate: addDaysYmd(getTodayYmd(), 12),
        }),
      }),
    );
    expect(result.statusCode).toBe(401);
    expect(result.body.error).toMatch(/Authorization/);
  });

  it("forbids a requester from listing all vacations or approving a request", async () => {
    const requester = await createTestUser("REQUESTER");
    const created = await insertRequest(requester, {
      startDate: addDaysYmd(getTodayYmd(), 10),
      endDate: addDaysYmd(getTodayYmd(), 12),
      status: "PENDING",
    });
    const token = signAuthToken(requester.id, requester.role);

    const listAll = await invoke(
      makeEvent({
        method: "GET",
        path: "/api/vacations",
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    expect(listAll.statusCode).toBe(403);

    const approve = await invoke(
      makeEvent({
        method: "PATCH",
        path: `/api/vacations/${created.id}/approve`,
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      }),
    );
    expect(approve.statusCode).toBe(403);
  });

  it("rejects a validator rejection without a comment", async () => {
    const requester = await createTestUser("REQUESTER");
    const validator = await createTestUser("VALIDATOR");
    const created = await insertRequest(requester, {
      startDate: addDaysYmd(getTodayYmd(), 10),
      endDate: addDaysYmd(getTodayYmd(), 12),
      status: "PENDING",
    });
    const token = signAuthToken(validator.id, validator.role);

    const result = await invoke(
      makeEvent({
        method: "PATCH",
        path: `/api/vacations/${created.id}/reject`,
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({ comment: "   " }),
      }),
    );
    expect(result.statusCode).toBe(400);
    expect(result.body.error).toMatch(/comment is required/);
  });

  it("creates a request and lists it on the calendar without rejected entries", async () => {
    const requester = await createTestUser("REQUESTER", "Calendar User");
    const token = signAuthToken(requester.id, requester.role);
    const startDate = addDaysYmd(getTodayYmd(), 10);
    const endDate = addDaysYmd(getTodayYmd(), 12);

    const created = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/vacations",
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({ startDate, endDate, reason: "Trip" }),
      }),
    );
    expect(created.statusCode).toBe(201);
    expect(created.body.status).toBe("PENDING");

    await insertRequest(requester, {
      startDate: addDaysYmd(getTodayYmd(), 11),
      endDate: addDaysYmd(getTodayYmd(), 11),
      status: "REJECTED",
    });

    const calendar = await invoke(
      makeEvent({
        method: "GET",
        path: "/api/vacations/calendar",
        queryStringParameters: { from: startDate, to: endDate },
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    expect(calendar.statusCode).toBe(200);
    expect(calendar.body.every((item: { status: string }) => item.status !== "REJECTED")).toBe(true);
    const createdEntry = calendar.body.find((item: { id: string }) => item.id === created.body.id);
    expect(createdEntry).toMatchObject({
      id: created.body.id,
      status: "PENDING",
      user: { id: requester.id, name: requester.name },
    });
    expect(created.body.workingDays).toEqual(expect.any(Number));
    expect(created.body.calendarDays).toEqual(expect.any(Number));
  });

  it("returns leave balance and exports CSV for validators", async () => {
    const requester = await createTestUser("REQUESTER", "Export User", 20);
    const validator = await createTestUser("VALIDATOR");
    const startDate = addDaysYmd(getTodayYmd(), 10);
    const endDate = addDaysYmd(getTodayYmd(), 12);
    await insertRequest(requester, { startDate, endDate, status: "PENDING", reason: "Trip" });
    const requesterToken = signAuthToken(requester.id, requester.role);
    const validatorToken = signAuthToken(validator.id, validator.role);

    const balance = await invoke(
      makeEvent({
        method: "GET",
        path: "/api/vacations/balance",
        headers: { authorization: `Bearer ${requesterToken}` },
      }),
    );
    expect(balance.statusCode).toBe(200);
    expect(balance.body).toMatchObject({
      annualAllowanceDays: 20,
      pendingDays: expect.any(Number),
      usedDays: 0,
    });

    const csv = await invoke(
      makeEvent({
        method: "GET",
        path: "/api/vacations/export",
        queryStringParameters: { userId: requester.id },
        headers: { authorization: `Bearer ${validatorToken}` },
      }),
    );
    expect(csv.statusCode).toBe(200);
    expect(csv.body.filename).toMatch(/\.csv$/);
    expect(csv.body.content).toContain("Export User");
    expect(csv.body.content).toContain("Working days");
  });
});
