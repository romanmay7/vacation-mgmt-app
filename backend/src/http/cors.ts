import http from "node:http";

const ALLOWED_METHODS = "OPTIONS,GET,POST,PUT,PATCH,DELETE";

export const corsHeaders = {
  "Access-Control-Allow-Origin": process.env.FRONT_END_URL || "*",
  "Access-Control-Allow-Methods": ALLOWED_METHODS,
  "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Requested-With",
  "Access-Control-Allow-Credentials": "true",
};

export function allowPatchCors(): void {
  const originalCreateServer = http.createServer.bind(http);

  http.createServer = ((
    ...args: Parameters<typeof http.createServer>
  ): ReturnType<typeof http.createServer> => {
    const listener = args.find((arg) => typeof arg === "function") as http.RequestListener | undefined;
    if (!listener) {
      return originalCreateServer(...args);
    }

    const wrapped: http.RequestListener = (req, res) => {
      const originalSetHeader = res.setHeader.bind(res);
      res.setHeader = ((name, value) => {
        if (String(name).toLowerCase() === "access-control-allow-methods") {
          return originalSetHeader(name, ALLOWED_METHODS);
        }
        return originalSetHeader(name, value);
      }) as typeof res.setHeader;

      const originalWriteHead = res.writeHead.bind(res);
      res.writeHead = ((statusCode: number, ...rest: unknown[]) => {
        if (rest[0] && typeof rest[0] === "object" && !Array.isArray(rest[0])) {
          const headers = rest[0] as http.OutgoingHttpHeaders;
          if (headers["Access-Control-Allow-Methods"] || headers["access-control-allow-methods"]) {
            headers["Access-Control-Allow-Methods"] = ALLOWED_METHODS;
          }
        }
        return originalWriteHead(statusCode, ...(rest as []));
      }) as typeof res.writeHead;

      return listener(req, res);
    };

    const nextArgs = args.map((arg) => (arg === listener ? wrapped : arg));
    return originalCreateServer(...(nextArgs as Parameters<typeof http.createServer>));
  }) as typeof http.createServer;
}
