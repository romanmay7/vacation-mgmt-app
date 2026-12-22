import { User, UserRole } from "../entities/User";
import { getDataSource } from "../config/dataSource";
import { AppError } from "../http/errors";
import { getHeader } from "../http/json";
import { AppRequest } from "../http/types";
import { verifyAuthToken } from "./jwt";

const usersByRequest = new WeakMap<AppRequest, User>();

function readBearerToken(request: AppRequest): string {
  const header = getHeader(request, "authorization");
  if (!header) {
    throw new AppError(401, "Missing Authorization header");
  }

  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw new AppError(401, "Invalid Authorization header");
  }

  return token;
}

export async function requireAuth(request: AppRequest): Promise<User> {
  const cached = usersByRequest.get(request);
  if (cached) {
    return cached;
  }

  const payload = verifyAuthToken(readBearerToken(request));
  const dataSource = await getDataSource();
  const user = await dataSource.getRepository(User).findOne({ where: { id: payload.sub } });

  if (!user) {
    throw new AppError(401, "Invalid or expired token");
  }

  usersByRequest.set(request, user);
  return user;
}

export function getAuthUser(request: AppRequest): User | undefined {
  return usersByRequest.get(request);
}

export function requireRole(user: User, ...roles: UserRole[]): User {
  if (!roles.includes(user.role)) {
    throw new AppError(403, "Forbidden");
  }
  return user;
}

export async function requireAuthRole(request: AppRequest, ...roles: UserRole[]): Promise<User> {
  const user = await requireAuth(request);
  return requireRole(user, ...roles);
}
