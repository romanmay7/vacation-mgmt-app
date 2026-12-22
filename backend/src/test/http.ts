import { dispatchRequest } from "../server";
import { AppRequest } from "../http/types";

export type TestHttpRequest = {
  method: string;
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: string | null;
};

export async function invoke(partial: TestHttpRequest) {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(partial.headers ?? {})) {
    headers[key.toLowerCase()] = value;
  }

  const rawBody = partial.body ?? null;
  let body: unknown = null;
  if (rawBody) {
    body = JSON.parse(rawBody) as unknown;
  }

  const request: AppRequest = {
    method: partial.method.toUpperCase(),
    path: partial.path,
    params: {},
    query: partial.query ?? {},
    headers,
    body,
    rawBody,
  };

  const result = await dispatchRequest(request);
  return {
    statusCode: result.statusCode,
    body: result.body,
  };
}
