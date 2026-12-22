import { getDataSource } from "../config/dataSource";
import { VacationAuditLog } from "../entities/VacationAuditLog";
import { DomainEvents, eventBus, VacationAuditEvent } from "../eventBus";

async function writeAudit(payload: VacationAuditEvent): Promise<void> {
  const repo = (await getDataSource()).getRepository(VacationAuditLog);
  await repo.save(
    repo.create({
      vacationRequestId: payload.vacationRequestId,
      actorId: payload.actorId,
      action: payload.action,
      note: payload.note,
    }),
  );
}

export function registerAuditController(): void {
  eventBus.on(DomainEvents.VACATION_CREATED, writeAudit);
  eventBus.on(DomainEvents.VACATION_UPDATED, writeAudit);
  eventBus.on(DomainEvents.VACATION_APPROVED, writeAudit);
  eventBus.on(DomainEvents.VACATION_REJECTED, writeAudit);
}
