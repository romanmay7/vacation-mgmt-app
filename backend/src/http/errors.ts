export class AppError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function errorBody(error: unknown): { error: string; details?: unknown } {
  if (error instanceof AppError) {
    return error.details === undefined
      ? { error: error.message }
      : { error: error.message, details: error.details };
  }

  if (error instanceof Error) {
    return { error: error.message };
  }

  return { error: "Internal server error" };
}

export function errorStatus(error: unknown): number {
  if (error instanceof AppError) {
    return error.statusCode;
  }
  return 500;
}
