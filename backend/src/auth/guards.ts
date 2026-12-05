import { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { User, UserRole } from "../entities/User";
import { getDataSource } from "../config/dataSource";
import { AppError } from "../http/errors";
import { getHeader } from "../http/json";
import { verifyAuthToken } from "./jwt";

const usersByEvent = new WeakMap<CommonEvent, User>();

function readBearerToken(event: CommonEvent): string {
  const header = getHeader(event, "authorization");
  if (!header) {
    throw new AppError(401, "Missing Authorization header");
  }

  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw new AppError(401, "Invalid Authorization header");
  }

  return token;
}

export async function requireAuth(event: CommonEvent): Promise<User> {
  const cached = usersByEvent.get(event);
  if (cached) {
    return cached;
  }

  const payload = verifyAuthToken(readBearerToken(event));
  const dataSource = await getDataSource();
  const user = await dataSource.getRepository(User).findOne({ where: { id: payload.sub } });

  if (!user) {
    throw new AppError(401, "Invalid or expired token");
  }

  usersByEvent.set(event, user);
  return user;
}

export function getAuthUser(event: CommonEvent): User | undefined {
  return usersByEvent.get(event);
}

export function requireRole(user: User, ...roles: UserRole[]): User {
  if (!roles.includes(user.role)) {
    throw new AppError(403, "Forbidden");
  }
  return user;
}

export async function requireAuthRole(event: CommonEvent, ...roles: UserRole[]): Promise<User> {
  const user = await requireAuth(event);
  return requireRole(user, ...roles);
}
