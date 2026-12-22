import { eventBus } from "../eventBus";
import { errorBody, errorStatus } from "../http/errors";
import { HttpEventPayload } from "../http/types";

export function listen(eventName: string, handler: (payload: HttpEventPayload) => Promise<void>): void {
  eventBus.on(eventName, async (payload: HttpEventPayload) => {
    try {
      await handler(payload);
    } catch (error) {
      const statusCode = errorStatus(error);
      if (statusCode >= 500) {
        console.error("controller error", error);
      }
      payload.reply(statusCode, errorBody(statusCode >= 500 ? new Error("Internal server error") : error));
    }
  });
}
