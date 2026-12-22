import { AppError } from "./errors";
import { AppRequest } from "./types";

export function parseJsonBody<T>(request: AppRequest): T {
  const parsed = parseJsonBodyOptional<T>(request);
  if (parsed === undefined) {
    throw new AppError(400, "Request body is required");
  }
  return parsed;
}

export function parseJsonBodyOptional<T>(request: AppRequest): T | undefined {
  if (request.body !== undefined && request.body !== null && typeof request.body === "object") {
    return request.body as T;
  }

  if (request.rawBody == null || request.rawBody === "") {
    return undefined;
  }

  const raw = request.rawBody.trim();
  if (!raw) {
    return undefined;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new AppError(400, "Invalid JSON body");
  }
}

export function getQueryParam(request: AppRequest, name: string): string | undefined {
  const value = request.query[name];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function getPathParam(request: AppRequest, name: string): string {
  const value = request.params[name];
  if (!value) {
    throw new AppError(400, `Missing path parameter: ${name}`);
  }
  return value;
}

export function getHeader(request: AppRequest, name: string): string | undefined {
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(request.headers)) {
    if (key.toLowerCase() === target && typeof value === "string") {
      return value;
    }
  }
  return undefined;
}
