import { config } from "dotenv";
import http from "node:http";
import { URL } from "node:url";
import { getDataSource } from "./config/dataSource";
import { getEnv } from "./config/env";
import { registerControllers } from "./controllers";
import { eventBus } from "./eventBus";
import { corsHeaders } from "./http/cors";
import { errorBody, errorStatus } from "./http/errors";
import { matchRoute } from "./http/routes";
import { AppRequest, DispatchResult, HttpEventPayload } from "./http/types";

config();

const MAX_BODY_BYTES = 1_000_000;

function headersFromIncoming(headers: http.IncomingHttpHeaders): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === "string") {
      result[key.toLowerCase()] = value;
    } else if (Array.isArray(value) && value[0]) {
      result[key.toLowerCase()] = value[0];
    }
  }
  return result;
}

function queryFromSearch(searchParams: URLSearchParams): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    query[key] = value;
  }
  return query;
}

async function readRawBody(req: http.IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      throw Object.assign(new Error("Request body too large"), { statusCode: 413 });
    }
    chunks.push(buffer);
  }

  if (chunks.length === 0) {
    return null;
  }
  return Buffer.concat(chunks).toString("utf8");
}

function parseBody(rawBody: string | null): unknown {
  if (rawBody == null || rawBody.trim() === "") {
    return null;
  }
  try {
    return JSON.parse(rawBody) as unknown;
  } catch {
    throw Object.assign(new Error("Invalid JSON body"), { statusCode: 400 });
  }
}

export async function dispatchRequest(request: AppRequest): Promise<DispatchResult> {
  registerControllers();

  const matched = matchRoute(request.method.toUpperCase(), request.path);
  if (!matched) {
    return { statusCode: 404, body: { error: "Route not found" } };
  }

  request.params = matched.params;

  let statusCode = 500;
  let body: unknown = { error: "Internal server error" };
  let replied = false;

  const payload: HttpEventPayload = {
    request,
    replied: false,
    reply: (code, responseBody) => {
      if (replied) {
        return;
      }
      replied = true;
      payload.replied = true;
      statusCode = code;
      body = responseBody === undefined ? null : responseBody;
    },
  };

  try {
    await eventBus.emitAsync(matched.event, payload);
    if (!replied) {
      return { statusCode: 500, body: { error: "No listener replied to the request event" } };
    }
    return { statusCode, body };
  } catch (error) {
    const code = errorStatus(error);
    if (code >= 500) {
      console.error("dispatch error", error);
    }
    return {
      statusCode: code,
      body: errorBody(code >= 500 ? new Error("Internal server error") : error),
    };
  }
}

function writeJson(res: http.ServerResponse, statusCode: number, body: unknown): void {
  const headers = {
    ...corsHeaders(),
    "Content-Type": "application/json; charset=utf-8",
  };

  if (statusCode === 204 || body == null) {
    res.writeHead(statusCode, corsHeaders());
    res.end();
    return;
  }

  res.writeHead(statusCode, headers);
  res.end(JSON.stringify(body));
}

export async function handleHttpRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  if ((req.method ?? "GET").toUpperCase() === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  try {
    await getDataSource();
    const host = req.headers.host ?? "localhost";
    const url = new URL(req.url ?? "/", `http://${host}`);
    const rawBody = await readRawBody(req);
    const request: AppRequest = {
      method: (req.method ?? "GET").toUpperCase(),
      path: url.pathname,
      params: {},
      query: queryFromSearch(url.searchParams),
      headers: headersFromIncoming(req.headers),
      body: parseBody(rawBody),
      rawBody,
    };

    const result = await dispatchRequest(request);
    writeJson(res, result.statusCode, result.body);
  } catch (error) {
    const statusCode =
      typeof error === "object" && error !== null && "statusCode" in error && typeof error.statusCode === "number"
        ? error.statusCode
        : errorStatus(error);
    writeJson(res, statusCode, errorBody(statusCode >= 500 ? new Error("Internal server error") : error));
  }
}

export function createAppServer(): http.Server {
  registerControllers();
  return http.createServer((req, res) => {
    void handleHttpRequest(req, res);
  });
}

export async function startServer(): Promise<http.Server> {
  await getDataSource();
  const port = getEnv().port;
  const server = createAppServer();
  await new Promise<void>((resolve) => {
    server.listen(port, () => resolve());
  });
  console.log(`Server is running on http://localhost:${port}`);
  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start local server", error);
    process.exit(1);
  });
}
