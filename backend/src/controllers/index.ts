import { registerAuditController } from "./auditController";
import { registerAuthController } from "./authController";
import { registerVacationController } from "./vacationController";

let registered = false;

export function registerControllers(): void {
  if (registered) {
    return;
  }
  registerAuthController();
  registerVacationController();
  registerAuditController();
  registered = true;
}
