import { In } from "typeorm";
import { getDataSource } from "../config/dataSource";
import { User, UserRole } from "../entities/User";
import { VacationRequest, VacationStatus } from "../entities/VacationRequest";

const trackedUserIds: string[] = [];

export async function createTestUser(role: UserRole, name?: string): Promise<User> {
  const repo = (await getDataSource()).getRepository(User);
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const user = await repo.save(
    repo.create({
      name: name ?? `Test ${role} ${suffix}`,
      email: `test-${role.toLowerCase()}-${suffix}@example.com`,
      passwordHash: "test-hash",
      role,
      annualAllowanceDays: 20,
    }),
  );
  trackedUserIds.push(user.id);
  return user;
}

export async function insertRequest(
  user: User,
  fields: {
    startDate: string;
    endDate: string;
    status?: VacationStatus;
    reason?: string | null;
    validatorComment?: string | null;
    reviewedById?: string | null;
  },
): Promise<VacationRequest> {
  const repo = (await getDataSource()).getRepository(VacationRequest);
  return repo.save(
    repo.create({
      userId: user.id,
      status: fields.status ?? "PENDING",
      reason: fields.reason ?? null,
      validatorComment: fields.validatorComment ?? null,
      reviewedById: fields.reviewedById ?? null,
      startDate: fields.startDate,
      endDate: fields.endDate,
    }),
  );
}

export async function cleanupTestUsers(): Promise<void> {
  if (trackedUserIds.length === 0) {
    return;
  }

  const dataSource = await getDataSource();
  await dataSource.getRepository(VacationRequest).delete({ userId: In(trackedUserIds) });
  await dataSource.getRepository(User).delete({ id: In(trackedUserIds) });
  trackedUserIds.length = 0;
}
