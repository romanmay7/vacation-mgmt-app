import "reflect-metadata";
import { config } from "dotenv";
import { afterAll, beforeAll } from "vitest";
import { closeDataSource, getDataSource } from "../config/dataSource";

config();

beforeAll(async () => {
  await getDataSource();
});

afterAll(async () => {
  await closeDataSource();
});
