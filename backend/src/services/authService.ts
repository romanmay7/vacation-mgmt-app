import bcrypt from "bcryptjs";
import { User, toPublicUser, PublicUser } from "../entities/User";
import { getDataSource } from "../config/dataSource";
import { signAuthToken } from "../auth/jwt";
import { AppError } from "../http/errors";

export type LoginInput = {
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

export function getCurrentUser(user: User): PublicUser {
  return toPublicUser(user);
}
