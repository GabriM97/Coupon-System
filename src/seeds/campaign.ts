import { DatabaseClient } from "../database/DatabaseClient.ts";

export async function seedCampaigns(db: DatabaseClient): Promise<void> {
  await db.campaign.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: "Discount Campaign",
      description: "This is a discount campaign",
      startTimestamp: new Date("2026-03-01"),
      endTimestamp: new Date("2026-03-31"),
      maxRedemptions: 10,
    },
  });

  console.log("Campaigns seeded");
}
