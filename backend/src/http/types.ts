export type AppRequest = {
  method: string;
  path: string;
  params: Record<string, string>;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: unknown;
  rawBody: string | null;
};

export type ReplyFn = (statusCode: number, body?: unknown) => void;

export type HttpEventPayload = {
  request: AppRequest;
  reply: ReplyFn;
  replied: boolean;
};

export type DispatchResult = {
  statusCode: number;
  body: unknown;
};
