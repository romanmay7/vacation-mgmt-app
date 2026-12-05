import { loadEnv } from "commoneventframework";

const envReady = loadEnv();

import "./generated/HandlerRegistry";

import path from "node:path";
import {
  APIGatewayProxyStructuredResultV2,
  Context,
  buildCommonEvent,
  getRouteConfig,
  resolveHandlerRef,
  setLambdaContext,
  startDevServer,
} from "commoneventframework";
import { CommonEvent, LambdaEvent } from "commoneventframework/dist/types/commonEvent";
import { getDataSource } from "./config/dataSource";
import { getEnv } from "./config/env";
import { allowPatchCors } from "./http/cors";
import { errorBody, errorStatus } from "./http/errors";
import { jsonResponse } from "./http/json";
import { HandlerFn, InputParserFn } from "./handlers/types";

const yamlPath = path.join(__dirname, "root.yaml");

function applyLocalPortFromEnv(): void {
  const port = String(getEnv().port);
  const existing = Number.parseInt(process.argv[3] ?? "", 10);
  if (Number.isNaN(existing)) {
    process.argv.splice(3, 0, port);
  }
}

export const handler = async (
  event: LambdaEvent,
  context: Context,
): Promise<APIGatewayProxyStructuredResultV2> => {
  await envReady;
  await getDataSource();
  await setLambdaContext(context);

  const commonEvent: CommonEvent = await buildCommonEvent(event, yamlPath);

  try {
    const routeConfig = getRouteConfig(commonEvent);

    if (!routeConfig || !routeConfig.handler) {
      return jsonResponse(404, { error: "Route not found" });
    }

    const handlerFn = resolveHandlerRef(routeConfig.handler) as HandlerFn | undefined;
    const parserFn = routeConfig.inputParser
      ? (resolveHandlerRef(routeConfig.inputParser) as InputParserFn | undefined)
      : undefined;

    if (!handlerFn) {
      return jsonResponse(500, { error: `Handler "${routeConfig.handler}" not found` });
    }

    const input = parserFn ? parserFn(commonEvent) : {};
    if (input && typeof input === "object" && "statusCode" in input && "body" in input) {
      return input as APIGatewayProxyStructuredResultV2;
    }

    const result = await handlerFn(input, commonEvent);

    if (result && typeof result === "object" && "statusCode" in result) {
      return result as APIGatewayProxyStructuredResultV2;
    }

    return jsonResponse(200, result as object);
  } catch (err) {
    const statusCode = errorStatus(err);
    if (statusCode >= 500) {
      console.error("handler error", err);
    }
    return jsonResponse(statusCode, errorBody(statusCode >= 500 ? new Error("Internal server error") : err));
  }
};

if (process.argv.includes("--local")) {
  envReady
    .then(() => getDataSource())
    .then(() => {
      applyLocalPortFromEnv();
      allowPatchCors();
      startDevServer(handler);
    })
    .catch((err) => {
      console.error("Failed to start local server", err);
      process.exit(1);
    });
}
