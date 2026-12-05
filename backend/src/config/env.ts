function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getEnv() {
  return {
    port: Number.parseInt(process.env.PORT ?? "3000", 10),
    dbHost: required("DB_HOST"),
    dbPort: Number.parseInt(required("DB_PORT"), 10),
    dbUser: required("DB_USER"),
    dbPass: required("DB_PASS"),
    dbName: required("DB_NAME"),
    jwtSecret: required("JWT_SECRET"),
  };
}
