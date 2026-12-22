import "reflect-metadata";
import { config } from "dotenv";
import { afterAll, beforeAll } from "vitest";
import { closeDataSource, getDataSource } from "../config/dataSource";
import { registerControllers } from "../controllers";

config();

beforeAll(async () => {
  registerControllers();
  await getDataSource();
});

afterAll(async () => {
  await closeDataSource();
});
