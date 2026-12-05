import bcrypt from "bcryptjs";
import { QueryFailedError } from "typeorm";
import { User, toPublicUser, PublicUser } from "../entities/User";
import { getDataSource } from "../config/dataSource";
import { signAuthToken } from "../auth/jwt";
import { AppError } from "../http/errors";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_ANNUAL_ALLOWANCE_DAYS = 20;
const BCRYPT_ROUNDS = 10;
const NAME_MIN = 2;
const NAME_MAX = 100;
const PASSWORD_MIN = 8;

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
};

export type LoginResult = {
  token: string;
  user: PublicUser;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function assertName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new AppError(400, "Name is required");
  }
  if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) {
    throw new AppError(400, `Name must be between ${NAME_MIN} and ${NAME_MAX} characters`);
  }
  return trimmed;
}

function assertEmail(email: string): string {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    throw new AppError(400, "Email is required");
  }
  if (!EMAIL_PATTERN.test(normalized)) {
    throw new AppError(400, "Email must be a valid email address");
  }
  return normalized;
}

function assertPassword(password: string): string {
  if (!password) {
    throw new AppError(400, "Password is required");
  }
  if (password.length < PASSWORD_MIN) {
    throw new AppError(400, `Password must be at least ${PASSWORD_MIN} characters`);
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new AppError(400, "Password must include a letter and a number");
  }
  return password;
}

function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as { code?: string } | undefined;
  return driverError?.code === "23505";
}

export async function login(input: LoginInput): Promise<LoginResult> {
  const email = normalizeEmail(input.email);
  const password = input.password;

  if (!email || !password) {
    throw new AppError(400, "Email and password are required");
  }

  const dataSource = await getDataSource();
  const user = await dataSource.getRepository(User).findOne({ where: { email } });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, "Invalid email or password");
  }

  return {
    token: signAuthToken(user.id, user.role),
    user: toPublicUser(user),
  };
}

export async function register(input: RegisterInput): Promise<LoginResult> {
  const name = assertName(input.name ?? "");
  const email = assertEmail(input.email ?? "");
  const password = assertPassword(input.password ?? "");

  const repo = (await getDataSource()).getRepository(User);
  const existing = await repo
    .createQueryBuilder("user")
    .where("LOWER(user.email) = :email", { email })
    .getOne();
  if (existing) {
    throw new AppError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    const saved = await repo.save(
      repo.create({
        name,
        email,
        passwordHash,
        role: "REQUESTER",
        annualAllowanceDays: DEFAULT_ANNUAL_ALLOWANCE_DAYS,
      }),
    );

    return {
      token: signAuthToken(saved.id, saved.role),
      user: toPublicUser(saved),
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, "An account with this email already exists");
    }
    throw error;
  }
}

export function getCurrentUser(user: User): PublicUser {
  return toPublicUser(user);
}
