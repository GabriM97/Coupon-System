import { DatabaseClient } from "../database/DatabaseClient.ts";
import { Role } from "../generated/prisma/client.js";

export async function seedUsers(db: DatabaseClient): Promise<void> {
  await db.user.upsert({
    where: { email: "admin@app.dev" },
    update: {},
    create: { id: 1, email: "admin@app.dev", role: Role.Admin },
  });

  await db.user.upsert({
    where: { email: "user@app.dev" },
    update: {},
    create: { id: 2, email: "user@app.dev", role: Role.User },
  });

  console.log("Users seeded");
}
