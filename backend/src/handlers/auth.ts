import { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { requireAuth } from "../auth/guards";
import { getCurrentUser, login, LoginInput, register, RegisterInput } from "../services/authService";
import { AppError } from "../http/errors";
import { jsonResponse, parseJsonBody } from "../http/json";
import { HandlerFn, InputParserFn } from "./types";

export const parseLoginInput: InputParserFn = (event: CommonEvent) => {
  const body = parseJsonBody<Partial<LoginInput>>(event);
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    throw new AppError(400, "Email and password are required");
  }

  return { email, password } satisfies LoginInput;
};

export const parseRegisterInput: InputParserFn = (event: CommonEvent) => {
  const body = parseJsonBody<Partial<RegisterInput>>(event);
  return {
    name: typeof body.name === "string" ? body.name : "",
    email: typeof body.email === "string" ? body.email : "",
    password: typeof body.password === "string" ? body.password : "",
  } satisfies RegisterInput;
};

export const loginHandler: HandlerFn = async (input) => {
  return login(input as LoginInput);
};

export const registerHandler: HandlerFn = async (input) => {
  const created = await register(input as RegisterInput);
  return jsonResponse(201, created);
};

export const meHandler: HandlerFn = async (_input, event) => {
  const user = await requireAuth(event);
  return getCurrentUser(user);
};
