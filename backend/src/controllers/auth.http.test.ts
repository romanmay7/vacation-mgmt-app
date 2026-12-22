import { afterEach, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { getDataSource } from "../config/dataSource";
import { User } from "../entities/User";
import { cleanupTestUsers, trackTestUser } from "../test/fixtures";
import { invoke } from "../test/http";

function uniqueEmail(label = "register"): string {
  return `test-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
}

afterEach(async () => {
  await cleanupTestUsers();
});

describe("POST /api/auth/register", () => {
  it("creates a REQUESTER, hashes the password, returns a JWT, and allows authenticated requests", async () => {
    const email = uniqueEmail("success");
    const result = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({
        name: "  Dana Lee  ",
        email: email.toUpperCase(),
        password: "Password123!",
      }),
    });

    expect(result.statusCode).toBe(201);
    const created = result.body as {
      token: string;
      user: { id: string; name: string; email: string; role: string; annualAllowanceDays: number };
    };
    expect(created.token).toEqual(expect.any(String));
    expect(created.user).toMatchObject({
      name: "Dana Lee",
      email,
      role: "REQUESTER",
      annualAllowanceDays: 20,
    });
    expect(created.user).not.toHaveProperty("passwordHash");
    trackTestUser(created.user.id);

    const stored = await (await getDataSource()).getRepository(User).findOneByOrFail({ id: created.user.id });
    expect(stored.passwordHash).not.toBe("Password123!");
    expect(await bcrypt.compare("Password123!", stored.passwordHash)).toBe(true);
    expect(stored.role).toBe("REQUESTER");

    const me = await invoke({
      method: "GET",
      path: "/api/auth/me",
      headers: { authorization: `Bearer ${created.token}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.body).toMatchObject({
      id: created.user.id,
      email,
      role: "REQUESTER",
    });

    const mine = await invoke({
      method: "GET",
      path: "/api/vacations/mine",
      headers: { authorization: `Bearer ${created.token}` },
    });
    expect(mine.statusCode).toBe(200);
    expect(mine.body).toEqual([]);
  });

  it("rejects a duplicate email with 409, including different casing", async () => {
    const email = uniqueEmail("dup");
    const first = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({
        name: "First User",
        email,
        password: "Password123!",
      }),
    });
    expect(first.statusCode).toBe(201);
    trackTestUser((first.body as { user: { id: string } }).user.id);

    const duplicate = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({
        name: "Second User",
        email: email.toUpperCase(),
        password: "Password123!",
      }),
    });
    expect(duplicate.statusCode).toBe(409);
    expect((duplicate.body as { error: string }).error).toMatch(/already exists/i);
  });

  it("rejects invalid or missing name, email, and password with 400", async () => {
    const missing = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({}),
    });
    expect(missing.statusCode).toBe(400);
    expect((missing.body as { error: string }).error).toMatch(/Name is required/);

    const shortName = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({ name: "A", email: uniqueEmail("name"), password: "Password123!" }),
    });
    expect(shortName.statusCode).toBe(400);
    expect((shortName.body as { error: string }).error).toMatch(/between 2 and 100/);

    const missingEmail = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({ name: "Dana Lee", password: "Password123!" }),
    });
    expect(missingEmail.statusCode).toBe(400);
    expect((missingEmail.body as { error: string }).error).toMatch(/Email is required/);

    const badEmail = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({ name: "Dana Lee", email: "not-an-email", password: "Password123!" }),
    });
    expect(badEmail.statusCode).toBe(400);
    expect((badEmail.body as { error: string }).error).toMatch(/valid email/i);

    const missingPassword = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({ name: "Dana Lee", email: uniqueEmail("nopw") }),
    });
    expect(missingPassword.statusCode).toBe(400);
    expect((missingPassword.body as { error: string }).error).toMatch(/Password is required/);

    const shortPassword = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({ name: "Dana Lee", email: uniqueEmail("short"), password: "Ab1" }),
    });
    expect(shortPassword.statusCode).toBe(400);
    expect((shortPassword.body as { error: string }).error).toMatch(/at least 8 characters/);

    const weakPassword = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({ name: "Dana Lee", email: uniqueEmail("weak"), password: "passwordonly" }),
    });
    expect(weakPassword.statusCode).toBe(400);
    expect((weakPassword.body as { error: string }).error).toMatch(/letter and a number/);
  });

  it("never grants VALIDATOR even if role is sent in the payload", async () => {
    const email = uniqueEmail("role");
    const result = await invoke({
      method: "POST",
      path: "/api/auth/register",
      body: JSON.stringify({
        name: "Elevated Attempt",
        email,
        password: "Password123!",
        role: "VALIDATOR",
      }),
    });

    expect(result.statusCode).toBe(201);
    const created = result.body as { user: { id: string; role: string } };
    trackTestUser(created.user.id);
    expect(created.user.role).toBe("REQUESTER");

    const stored = await (await getDataSource()).getRepository(User).findOneByOrFail({ id: created.user.id });
    expect(stored.role).toBe("REQUESTER");
  });
});
