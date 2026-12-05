import "reflect-metadata";
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { In } from "typeorm";
import { getDataSource } from "./config/dataSource";
import { User, UserRole } from "./entities/User";
import { VacationAuditLog } from "./entities/VacationAuditLog";
import { VacationRequest, VacationStatus } from "./entities/VacationRequest";

config();

const SEED_PASSWORD = "Password123!";

type SeedUser = {
  name: string;
  email: string;
  role: UserRole;
  annualAllowanceDays: number;
};

type SeedRequest = {
  email: string;
  startDate: string;
  endDate: string;
  reason: string | null;
  status: VacationStatus;
  validatorComment: string | null;
};

const SEED_USERS: SeedUser[] = [
  {
    name: "Morgan Vale",
    email: "validator@company.com",
    role: "VALIDATOR",
    annualAllowanceDays: 25,
  },
  {
    name: "Alice Nguyen",
    email: "alice@company.com",
    role: "REQUESTER",
    annualAllowanceDays: 20,
  },
  {
    name: "Bob Ramirez",
    email: "bob@company.com",
    role: "REQUESTER",
    annualAllowanceDays: 22,
  },
  {
    name: "Charlie Patel",
    email: "charlie@company.com",
    role: "REQUESTER",
    annualAllowanceDays: 20,
  },
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function ymd(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function monthOffset(base: Date, months: number): { year: number; month: number } {
  const date = new Date(base.getFullYear(), base.getMonth() + months, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function clampDay(year: number, month: number, day: number): string {
  return ymd(year, month, Math.min(day, lastDayOfMonth(year, month)));
}

function buildSeedRequests(now: Date): SeedRequest[] {
  const current = monthOffset(now, 0);
  const previous = monthOffset(now, -1);
  const next = monthOffset(now, 1);

  return [
    {
      email: "alice@company.com",
      startDate: clampDay(current.year, current.month, 8),
      endDate: clampDay(current.year, current.month, 12),
      reason: "Family visit",
      status: "APPROVED",
      validatorComment: "Approved. Coverage is in place.",
    },
    {
      email: "alice@company.com",
      startDate: clampDay(current.year, current.month, 22),
      endDate: clampDay(current.year, current.month, 24),
      reason: "Holiday travel",
      status: "PENDING",
      validatorComment: null,
    },
    {
      email: "alice@company.com",
      startDate: clampDay(previous.year, previous.month, 10),
      endDate: clampDay(previous.year, previous.month, 14),
      reason: "Conference recovery days",
      status: "REJECTED",
      validatorComment: "Team delivery week — please pick another range.",
    },
    {
      email: "bob@company.com",
      startDate: clampDay(current.year, current.month, 10),
      endDate: clampDay(current.year, current.month, 12),
      reason: "Medical appointment",
      status: "PENDING",
      validatorComment: null,
    },
    {
      email: "bob@company.com",
      startDate: clampDay(next.year, next.month, 5),
      endDate: clampDay(next.year, next.month, 9),
      reason: "Winter break",
      status: "APPROVED",
      validatorComment: "Looks good for January.",
    },
    {
      email: "bob@company.com",
      startDate: clampDay(current.year, current.month, 1),
      endDate: clampDay(current.year, current.month, 3),
      reason: "Personal day cluster",
      status: "REJECTED",
      validatorComment: "Too many overlapping absences that week.",
    },
    {
      email: "charlie@company.com",
      startDate: clampDay(current.year, current.month, 28),
      endDate: clampDay(current.year, current.month, 31),
      reason: "Year-end rest",
      status: "APPROVED",
      validatorComment: "Approved.",
    },
    {
      email: "charlie@company.com",
      startDate: clampDay(next.year, next.month, 19),
      endDate: clampDay(next.year, next.month, 23),
      reason: "Family trip",
      status: "PENDING",
      validatorComment: null,
    },
    {
      email: "charlie@company.com",
      startDate: clampDay(next.year, next.month, 12),
      endDate: clampDay(next.year, next.month, 13),
      reason: "Long weekend",
      status: "REJECTED",
      validatorComment: "Please keep this week available for the launch.",
    },
  ];
}

async function upsertUsers(passwordHash: string): Promise<Map<string, User>> {
  const dataSource = await getDataSource();
  const userRepo = dataSource.getRepository(User);
  const usersByEmail = new Map<string, User>();

  for (const seed of SEED_USERS) {
    let user = await userRepo.findOne({ where: { email: seed.email } });
    if (!user) {
      user = userRepo.create({
        ...seed,
        passwordHash,
      });
    } else {
      user.name = seed.name;
      user.role = seed.role;
      user.annualAllowanceDays = seed.annualAllowanceDays;
      user.passwordHash = passwordHash;
    }
    usersByEmail.set(seed.email, await userRepo.save(user));
  }

  return usersByEmail;
}

async function seedVacationRequests(usersByEmail: Map<string, User>): Promise<void> {
  const dataSource = await getDataSource();
  const requestRepo = dataSource.getRepository(VacationRequest);
  const auditRepo = dataSource.getRepository(VacationAuditLog);
  const requesterEmails = SEED_USERS.filter((user) => user.role === "REQUESTER").map((user) => user.email);
  const requesterIds = requesterEmails
    .map((email) => usersByEmail.get(email)?.id)
    .filter((id): id is string => Boolean(id));

  if (requesterIds.length > 0) {
    const existing = await requestRepo.find({
      where: { userId: In(requesterIds) },
      select: ["id"],
    });
    const existingIds = existing.map((request) => request.id);
    if (existingIds.length > 0) {
      await auditRepo.delete({ vacationRequestId: In(existingIds) });
    }
    await requestRepo.delete({ userId: In(requesterIds) });
  }

  const validator = usersByEmail.get("validator@company.com");
  if (!validator) {
    throw new Error("Validator user was not seeded");
  }

  const requests = buildSeedRequests(new Date()).map((seed) => {
    const owner = usersByEmail.get(seed.email);
    if (!owner) {
      throw new Error(`Missing seed user ${seed.email}`);
    }

    const reviewed = seed.status !== "PENDING";
    return requestRepo.create({
      userId: owner.id,
      startDate: seed.startDate,
      endDate: seed.endDate,
      reason: seed.reason,
      status: seed.status,
      validatorComment: seed.validatorComment,
      reviewedById: reviewed ? validator.id : null,
    });
  });

  const saved = await requestRepo.save(requests);
  const audits = saved.flatMap((request) => {
    const owner = request.userId;
    const created = auditRepo.create({
      vacationRequestId: request.id,
      actorId: owner,
      action: "CREATED" as const,
      note: request.reason,
    });
    if (request.status === "PENDING") {
      return [created];
    }
    return [
      created,
      auditRepo.create({
        vacationRequestId: request.id,
        actorId: validator.id,
        action: request.status === "APPROVED" ? "APPROVED" : "REJECTED",
        note: request.validatorComment,
      }),
    ];
  });
  await auditRepo.save(audits);
}

async function seed(): Promise<void> {
  const dataSource = await getDataSource();
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  const usersByEmail = await upsertUsers(passwordHash);
  await seedVacationRequests(usersByEmail);

  console.log("Seed complete:");
  for (const user of usersByEmail.values()) {
    console.log(`  ${user.role.padEnd(10)} ${user.email} / ${SEED_PASSWORD}`);
  }

  await dataSource.destroy();
}

seed().catch((error) => {
  console.error("Seed failed", error);
  process.exit(1);
});
