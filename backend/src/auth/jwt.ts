import jwt from "jsonwebtoken";
import { UserRole } from "../entities/User";
import { getEnv } from "../config/env";
import { AppError } from "../http/errors";

export type AuthTokenPayload = {
  sub: string;
  role: UserRole;
};

export function signAuthToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role } satisfies AuthTokenPayload, getEnv().jwtSecret, {
    expiresIn: "12h",
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  try {
    const payload = jwt.verify(token, getEnv().jwtSecret);
    if (
      typeof payload !== "object" ||
      payload === null ||
      typeof payload.sub !== "string" ||
      (payload.role !== "REQUESTER" && payload.role !== "VALIDATOR")
    ) {
      throw new AppError(401, "Invalid or expired token");
    }
    return { sub: payload.sub, role: payload.role };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, "Invalid or expired token");
  }
}
