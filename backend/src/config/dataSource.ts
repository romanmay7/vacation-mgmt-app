import "reflect-metadata";
import { types } from "pg";
import { DataSource } from "typeorm";
import { User } from "../entities/User";
import { VacationAuditLog } from "../entities/VacationAuditLog";
import { VacationRequest } from "../entities/VacationRequest";
import { getEnv } from "./env";

// Keep DATE columns as YYYY-MM-DD strings so local timezones cannot shift them.
types.setTypeParser(types.builtins.DATE, (value: string) => value);

let dataSource: DataSource | null = null;
let initPromise: Promise<DataSource> | null = null;

export function createDataSource(): DataSource {
  const env = getEnv();
  return new DataSource({
    type: "postgres",
    host: env.dbHost,
    port: env.dbPort,
    username: env.dbUser,
    password: env.dbPass,
    database: env.dbName,
    entities: [User, VacationRequest, VacationAuditLog],
    synchronize: true,
    logging: false,
  });
}

export function getDataSource(): Promise<DataSource> {
  if (!initPromise) {
    dataSource = createDataSource();
    initPromise = dataSource.initialize().catch((error) => {
      dataSource = null;
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

export function getInitializedDataSource(): DataSource {
  if (!dataSource?.isInitialized) {
    throw new Error("Database is not initialized");
  }
  return dataSource;
}

export async function closeDataSource(): Promise<void> {
  if (dataSource?.isInitialized) {
    await dataSource.destroy();
  }
  dataSource = null;
  initPromise = null;
}
