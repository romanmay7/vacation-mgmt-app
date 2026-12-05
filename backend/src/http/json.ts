import { Response } from "commoneventframework";
import { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { AppError } from "./errors";

export function jsonResponse(statusCode: number, body: object) {
  return new Response(statusCode, body, {
    "Access-Control-Allow-Origin": process.env.FRONT_END_URL || "*",
    "Access-Control-Allow-Methods": "OPTIONS,GET,POST,PUT,PATCH,DELETE",
  });
}

export function parseJsonBody<T>(event: CommonEvent): T {
  const parsed = parseJsonBodyOptional<T>(event);
  if (parsed === undefined) {
    throw new AppError(400, "Request body is required");
  }
  return parsed;
}

export function parseJsonBodyOptional<T>(event: CommonEvent): T | undefined {
  if (event.body == null || event.body === "") {
    return undefined;
  }

  const raw = typeof event.body === "string" ? event.body : JSON.stringify(event.body);
  if (!raw.trim()) {
    return undefined;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new AppError(400, "Invalid JSON body");
  }
}

export function getQueryParam(event: CommonEvent, name: string): string | undefined {
  const value = event.queryStringParameters?.[name];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function getPathParam(event: CommonEvent, name: string): string {
  const value = event.pathParameters?.[name];
  if (!value) {
    throw new AppError(400, `Missing path parameter: ${name}`);
  }
  return value;
}

export function getHeader(event: CommonEvent, name: string): string | undefined {
  const headers = event.headers ?? {};
  const target = name.toLowerCase();

  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target && typeof value === "string") {
      return value;
    }
  }

  return undefined;
}
