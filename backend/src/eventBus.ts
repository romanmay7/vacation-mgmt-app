import { EventEmitter } from "node:events";

/**
 * Central Event Bus. HTTP routing emits domain events; controllers register
 * listeners. emitAsync waits for async listeners so side effects (audit log)
 * finish before the HTTP reply is finalized.
 */
class AppEventBus extends EventEmitter {
  async emitAsync(eventName: string, payload: unknown): Promise<unknown[]> {
    const listeners = this.listeners(eventName) as Array<(value: unknown) => unknown>;
    return Promise.all(listeners.map((listener) => Promise.resolve(listener(payload))));
  }
}

export const eventBus = new AppEventBus();
eventBus.setMaxListeners(50);

export const HttpEvents = {
  AUTH_LOGIN: "auth.login",
  AUTH_REGISTER: "auth.register",
  AUTH_ME: "auth.me",
  VACATION_CREATE: "vacation.create",
  VACATION_LIST_MINE: "vacation.listMine",
  VACATION_BALANCE: "vacation.balance",
  VACATION_LIST_ALL: "vacation.listAll",
  VACATION_UPDATE: "vacation.update",
  VACATION_DELETE: "vacation.delete",
  VACATION_APPROVE: "vacation.approve",
  VACATION_REJECT: "vacation.reject",
  VACATION_CALENDAR: "vacation.calendar",
  VACATION_ACTIVITY: "vacation.activity",
  VACATION_EXPORT_CSV: "vacation.exportCsv",
  VACATION_EXPORT_CALENDAR_ICS: "vacation.exportCalendarIcs",
  VACATION_EXPORT_REQUEST_ICS: "vacation.exportRequestIcs",
} as const;

export const DomainEvents = {
  VACATION_CREATED: "vacation.created",
  VACATION_UPDATED: "vacation.updated",
  VACATION_APPROVED: "vacation.approved",
  VACATION_REJECTED: "vacation.rejected",
} as const;

export type VacationAuditEvent = {
  vacationRequestId: string;
  actorId: string;
  action: "CREATED" | "UPDATED" | "APPROVED" | "REJECTED";
  note: string | null;
};
