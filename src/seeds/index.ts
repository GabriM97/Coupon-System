import { seedUsers } from "./user.js";
import { seedCampaigns } from "./campaign.js";
import { seedCoupons } from "./coupon.js";
import { DatabaseClient } from "../database/DatabaseClient.ts";

const db = new DatabaseClient();

async function seed(): Promise<void> {
  console.log("Seeding database...");

  await seedUsers(db);
  await seedCampaigns(db);
  await seedCoupons(db);

  console.log("Done.");
}

seed()
  .catch((e) => {
    console.error(`Seeding failed:, ${e}`);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
