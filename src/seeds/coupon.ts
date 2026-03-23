import { DatabaseClient } from "../database/DatabaseClient.ts";

export async function seedCoupons(db: DatabaseClient): Promise<void> {
  await db.coupon.upsert({
    where: { code: "DISCOUNT_CODE" },
    update: {},
    create: {
      code: "DISCOUNT_CODE",
      expirationTimestamp: new Date("2026-03-31"),
      maxRedemptions: 10,
      campaignId: 1,
    },
  });

  console.log("Coupons seeded");
}
