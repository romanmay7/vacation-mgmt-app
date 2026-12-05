import { Response } from "commoneventframework";
import { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { AppError } from "./errors";

export function jsonResponse(statusCode: number, body: object) {
  return new Response(statusCode, body, {
    "Access-Control-Allow-Origin": process.env.FRONT_END_URL || "*",
  });
}

export function parseJsonBody<T>(event: CommonEvent): T {
  if (event.body == null || event.body === "") {
    throw new AppError(400, "Request body is required");
  }

  const raw = typeof event.body === "string" ? event.body : JSON.stringify(event.body);

  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new AppError(400, "Invalid JSON body");
  }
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
