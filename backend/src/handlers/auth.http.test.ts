import { afterEach, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { Context } from "commoneventframework";
import { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { handler } from "../index";
import { getDataSource } from "../config/dataSource";
import { User } from "../entities/User";
import { cleanupTestUsers, trackTestUser } from "../test/fixtures";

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

function uniqueEmail(label = "register"): string {
  return `test-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
}

afterEach(async () => {
  await cleanupTestUsers();
});

describe("POST /api/auth/register", () => {
  it("creates a REQUESTER, hashes the password, returns a JWT, and allows authenticated requests", async () => {
    const email = uniqueEmail("success");
    const result = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({
          name: "  Dana Lee  ",
          email: email.toUpperCase(),
          password: "Password123!",
        }),
      }),
    );

    expect(result.statusCode).toBe(201);
    expect(result.body.token).toEqual(expect.any(String));
    expect(result.body.user).toMatchObject({
      name: "Dana Lee",
      email,
      role: "REQUESTER",
      annualAllowanceDays: 20,
    });
    expect(result.body.user).not.toHaveProperty("passwordHash");
    trackTestUser(result.body.user.id);

    const stored = await (await getDataSource()).getRepository(User).findOneByOrFail({ id: result.body.user.id });
    expect(stored.passwordHash).not.toBe("Password123!");
    expect(await bcrypt.compare("Password123!", stored.passwordHash)).toBe(true);
    expect(stored.role).toBe("REQUESTER");

    const me = await invoke(
      makeEvent({
        method: "GET",
        path: "/api/auth/me",
        headers: { authorization: `Bearer ${result.body.token}` },
      }),
    );
    expect(me.statusCode).toBe(200);
    expect(me.body).toMatchObject({
      id: result.body.user.id,
      email,
      role: "REQUESTER",
    });

    const mine = await invoke(
      makeEvent({
        method: "GET",
        path: "/api/vacations/mine",
        headers: { authorization: `Bearer ${result.body.token}` },
      }),
    );
    expect(mine.statusCode).toBe(200);
    expect(mine.body).toEqual([]);
  });

  it("rejects a duplicate email with 409, including different casing", async () => {
    const email = uniqueEmail("dup");
    const first = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({
          name: "First User",
          email,
          password: "Password123!",
        }),
      }),
    );
    expect(first.statusCode).toBe(201);
    trackTestUser(first.body.user.id);

    const duplicate = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({
          name: "Second User",
          email: email.toUpperCase(),
          password: "Password123!",
        }),
      }),
    );
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.body.error).toMatch(/already exists/i);
  });

  it("rejects invalid or missing name, email, and password with 400", async () => {
    const missing = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({}),
      }),
    );
    expect(missing.statusCode).toBe(400);
    expect(missing.body.error).toMatch(/Name is required/);

    const shortName = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({ name: "A", email: uniqueEmail("name"), password: "Password123!" }),
      }),
    );
    expect(shortName.statusCode).toBe(400);
    expect(shortName.body.error).toMatch(/between 2 and 100/);

    const missingEmail = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({ name: "Dana Lee", password: "Password123!" }),
      }),
    );
    expect(missingEmail.statusCode).toBe(400);
    expect(missingEmail.body.error).toMatch(/Email is required/);

    const badEmail = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({ name: "Dana Lee", email: "not-an-email", password: "Password123!" }),
      }),
    );
    expect(badEmail.statusCode).toBe(400);
    expect(badEmail.body.error).toMatch(/valid email/i);

    const missingPassword = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({ name: "Dana Lee", email: uniqueEmail("nopw") }),
      }),
    );
    expect(missingPassword.statusCode).toBe(400);
    expect(missingPassword.body.error).toMatch(/Password is required/);

    const shortPassword = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({ name: "Dana Lee", email: uniqueEmail("short"), password: "Ab1" }),
      }),
    );
    expect(shortPassword.statusCode).toBe(400);
    expect(shortPassword.body.error).toMatch(/at least 8 characters/);

    const weakPassword = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({ name: "Dana Lee", email: uniqueEmail("weak"), password: "passwordonly" }),
      }),
    );
    expect(weakPassword.statusCode).toBe(400);
    expect(weakPassword.body.error).toMatch(/letter and a number/);
  });

  it("never grants VALIDATOR even if role is sent in the payload", async () => {
    const email = uniqueEmail("role");
    const result = await invoke(
      makeEvent({
        method: "POST",
        path: "/api/auth/register",
        body: JSON.stringify({
          name: "Elevated Attempt",
          email,
          password: "Password123!",
          role: "VALIDATOR",
        }),
      }),
    );

    expect(result.statusCode).toBe(201);
    trackTestUser(result.body.user.id);
    expect(result.body.user.role).toBe("REQUESTER");

    const stored = await (await getDataSource()).getRepository(User).findOneByOrFail({ id: result.body.user.id });
    expect(stored.role).toBe("REQUESTER");
  });
});
