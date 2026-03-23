import "dotenv/config";
import { DatabaseClient } from "../database/DatabaseClient.ts";
import { execSync } from "node:child_process";

export const setup = async () => {
  const db = new DatabaseClient({
    datasourceUrl: process.env.DATABASE_URL, // connect to default db
  });

  try {
    console.log("creating test database");
    await db.$executeRawUnsafe(
      `CREATE DATABASE ${process.env.DATABASE_NAME_TEST}`,
    );
  } catch (error) {
    console.log("database already exists");
  }
  db.$disconnect();

  console.log("running test db setup");

  execSync(`npm run test:setup`);

  console.log("done setting up test database.");
};
