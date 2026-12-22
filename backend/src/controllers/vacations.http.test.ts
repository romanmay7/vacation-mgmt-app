import { afterEach, describe, expect, it } from "vitest";
import { signAuthToken } from "../auth/jwt";
import { addDaysYmd, getTodayYmd } from "../utils/dates";
import { cleanupTestUsers, createTestUser, insertRequest } from "../test/fixtures";
import { invoke } from "../test/http";

afterEach(async () => {
  await cleanupTestUsers();
});

describe("Vacation HTTP endpoints", () => {
  it("requires a bearer token to create a vacation", async () => {
    const result = await invoke({
      method: "POST",
      path: "/api/vacations",
      body: JSON.stringify({
        startDate: addDaysYmd(getTodayYmd(), 10),
        endDate: addDaysYmd(getTodayYmd(), 12),
      }),
    });
    expect(result.statusCode).toBe(401);
    expect((result.body as { error: string }).error).toMatch(/Authorization/);
  });

  it("forbids a requester from listing all vacations or approving a request", async () => {
    const requester = await createTestUser("REQUESTER");
    const created = await insertRequest(requester, {
      startDate: addDaysYmd(getTodayYmd(), 10),
      endDate: addDaysYmd(getTodayYmd(), 12),
      status: "PENDING",
    });
    const token = signAuthToken(requester.id, requester.role);

    const listAll = await invoke({
      method: "GET",
      path: "/api/vacations",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listAll.statusCode).toBe(403);

    const approve = await invoke({
      method: "PATCH",
      path: `/api/vacations/${created.id}/approve`,
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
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

    const result = await invoke({
      method: "PATCH",
      path: `/api/vacations/${created.id}/reject`,
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ comment: "   " }),
    });
    expect(result.statusCode).toBe(400);
    expect((result.body as { error: string }).error).toMatch(/comment is required/);
  });

  it("creates a request and lists it on the calendar without rejected entries", async () => {
    const requester = await createTestUser("REQUESTER", "Calendar User");
    const token = signAuthToken(requester.id, requester.role);
    const startDate = addDaysYmd(getTodayYmd(), 10);
    const endDate = addDaysYmd(getTodayYmd(), 12);

    const created = await invoke({
      method: "POST",
      path: "/api/vacations",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ startDate, endDate, reason: "Trip" }),
    });
    expect(created.statusCode).toBe(201);
    const createdBody = created.body as { id: string; status: string; workingDays: number; calendarDays: number };
    expect(createdBody.status).toBe("PENDING");

    await insertRequest(requester, {
      startDate: addDaysYmd(getTodayYmd(), 11),
      endDate: addDaysYmd(getTodayYmd(), 11),
      status: "REJECTED",
    });

    const calendar = await invoke({
      method: "GET",
      path: "/api/vacations/calendar",
      query: { from: startDate, to: endDate },
      headers: { authorization: `Bearer ${token}` },
    });
    expect(calendar.statusCode).toBe(200);
    const entries = calendar.body as Array<{ id: string; status: string; user: { id: string; name: string } }>;
    expect(entries.every((item) => item.status !== "REJECTED")).toBe(true);
    const createdEntry = entries.find((item) => item.id === createdBody.id);
    expect(createdEntry).toMatchObject({
      id: createdBody.id,
      status: "PENDING",
      user: { id: requester.id, name: requester.name },
    });
    expect(createdBody.workingDays).toEqual(expect.any(Number));
    expect(createdBody.calendarDays).toEqual(expect.any(Number));
  });

  it("returns leave balance and exports CSV for validators", async () => {
    const requester = await createTestUser("REQUESTER", "Export User", 20);
    const validator = await createTestUser("VALIDATOR");
    const startDate = addDaysYmd(getTodayYmd(), 10);
    const endDate = addDaysYmd(getTodayYmd(), 12);
    await insertRequest(requester, { startDate, endDate, status: "PENDING", reason: "Trip" });
    const requesterToken = signAuthToken(requester.id, requester.role);
    const validatorToken = signAuthToken(validator.id, validator.role);

    const balance = await invoke({
      method: "GET",
      path: "/api/vacations/balance",
      headers: { authorization: `Bearer ${requesterToken}` },
    });
    expect(balance.statusCode).toBe(200);
    expect(balance.body).toMatchObject({
      annualAllowanceDays: 20,
      pendingDays: expect.any(Number),
      usedDays: 0,
    });

    const csv = await invoke({
      method: "GET",
      path: "/api/vacations/export",
      query: { userId: requester.id },
      headers: { authorization: `Bearer ${validatorToken}` },
    });
    expect(csv.statusCode).toBe(200);
    const csvBody = csv.body as { filename: string; content: string };
    expect(csvBody.filename).toMatch(/\.csv$/);
    expect(csvBody.content).toContain("Export User");
    expect(csvBody.content).toContain("Working days");
  });
});
