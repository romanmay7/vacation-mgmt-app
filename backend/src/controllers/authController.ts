import { requireAuth } from "../auth/guards";
import { HttpEvents } from "../eventBus";
import { AppError } from "../http/errors";
import { parseJsonBody } from "../http/json";
import { getCurrentUser, login, LoginInput, register, RegisterInput } from "../services/authService";
import { listen } from "./listen";

export function registerAuthController(): void {
  listen(HttpEvents.AUTH_LOGIN, async ({ request, reply }) => {
    const body = parseJsonBody<Partial<LoginInput>>(request);
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      throw new AppError(400, "Email and password are required");
    }
    reply(200, await login({ email, password }));
  });

  listen(HttpEvents.AUTH_REGISTER, async ({ request, reply }) => {
    const body = parseJsonBody<Partial<RegisterInput>>(request);
    const created = await register({
      name: typeof body.name === "string" ? body.name : "",
      email: typeof body.email === "string" ? body.email : "",
      password: typeof body.password === "string" ? body.password : "",
    });
    reply(201, created);
  });

  listen(HttpEvents.AUTH_ME, async ({ request, reply }) => {
    const user = await requireAuth(request);
    reply(200, getCurrentUser(user));
  });
}
