export const ALLOWED_METHODS = "OPTIONS,GET,POST,PUT,PATCH,DELETE";

export function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": process.env.FRONT_END_URL || "*",
    "Access-Control-Allow-Methods": ALLOWED_METHODS,
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Requested-With",
    "Access-Control-Allow-Credentials": "true",
  };
}
