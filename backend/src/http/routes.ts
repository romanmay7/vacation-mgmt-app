import { HttpEvents } from "../eventBus";

export type RouteDefinition = {
  method: string;
  pattern: string;
  event: string;
};

export const routes: RouteDefinition[] = [
  { method: "POST", pattern: "/api/auth/login", event: HttpEvents.AUTH_LOGIN },
  { method: "POST", pattern: "/api/auth/register", event: HttpEvents.AUTH_REGISTER },
  { method: "GET", pattern: "/api/auth/me", event: HttpEvents.AUTH_ME },
  { method: "GET", pattern: "/api/vacations/mine", event: HttpEvents.VACATION_LIST_MINE },
  { method: "GET", pattern: "/api/vacations/balance", event: HttpEvents.VACATION_BALANCE },
  { method: "GET", pattern: "/api/vacations/export", event: HttpEvents.VACATION_EXPORT_CSV },
  { method: "GET", pattern: "/api/vacations/calendar.ics", event: HttpEvents.VACATION_EXPORT_CALENDAR_ICS },
  { method: "GET", pattern: "/api/vacations/calendar", event: HttpEvents.VACATION_CALENDAR },
  { method: "GET", pattern: "/api/vacations", event: HttpEvents.VACATION_LIST_ALL },
  { method: "POST", pattern: "/api/vacations", event: HttpEvents.VACATION_CREATE },
  { method: "GET", pattern: "/api/vacations/:id/activity", event: HttpEvents.VACATION_ACTIVITY },
  { method: "GET", pattern: "/api/vacations/:id/ics", event: HttpEvents.VACATION_EXPORT_REQUEST_ICS },
  { method: "PATCH", pattern: "/api/vacations/:id/approve", event: HttpEvents.VACATION_APPROVE },
  { method: "PATCH", pattern: "/api/vacations/:id/reject", event: HttpEvents.VACATION_REJECT },
  { method: "PATCH", pattern: "/api/vacations/:id", event: HttpEvents.VACATION_UPDATE },
  { method: "DELETE", pattern: "/api/vacations/:id", event: HttpEvents.VACATION_DELETE },
];

export function matchRoute(
  method: string,
  path: string,
): { event: string; params: Record<string, string> } | null {
  const normalizedPath = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;

  for (const route of routes) {
    if (route.method !== method) {
      continue;
    }
    const params = matchPattern(route.pattern, normalizedPath);
    if (params) {
      return { event: route.event, params };
    }
  }
  return null;
}

function matchPattern(pattern: string, path: string): Record<string, string> | null {
  const patternParts = pattern.split("/");
  const pathParts = path.split("/");
  if (patternParts.length !== pathParts.length) {
    return null;
  }

  const params: Record<string, string> = {};
  for (let index = 0; index < patternParts.length; index += 1) {
    const expected = patternParts[index];
    const actual = pathParts[index];
    if (expected.startsWith(":")) {
      if (!actual) {
        return null;
      }
      params[expected.slice(1)] = decodeURIComponent(actual);
      continue;
    }
    if (expected !== actual) {
      return null;
    }
  }
  return params;
}
