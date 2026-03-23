import "dotenv/config";
import { DatabaseClient } from "../../database/DatabaseClient.ts";
import { test as baseTest } from "vitest";
import { Role, Status } from "../../generated/prisma/client.ts";

export const test = baseTest.extend("db", ({}, { onCleanup }) => {
  const db = new DatabaseClient({
    datasourceUrl: process.env.DATABASE_URL_TEST,
  });

  onCleanup(async () => {
    await db.$executeRawUnsafe(
      'TRUNCATE "Campaign", "Coupon", "User", "Redemption" RESTART IDENTITY CASCADE',
    );
  });

  return db;
});

const oneDay = 24 * 60 * 60 * 1000; // h * m * s * ms

/**
 * Add a new user to DB.
 * @param db
 * @param customProps
 * @returns
 */
export const addUser = (
  db: DatabaseClient,
  customProps: Record<string, any> = {},
) => {
  const now = Date.now();

  return db.user.create({
    data: {
      // id: 1,   // omit id, will be autoincremented
      email: `test+${now}@test.com`,
      role: Role.User,
      ...customProps,
    },
  });
};

/**
 * Add a new campaign to DB.
 * @param db
 * @param customProps
 * @returns
 */
export const addCampaign = (
  db: DatabaseClient,
  customProps: Record<string, any> = {},
) => {
  const now = Date.now();

  return db.campaign.create({
    data: {
      // id: 1,   // omit id, will be autoincremented
      name: `campaign-${now}`,
      description: "campaign description",
      status: Status.Available,
      startTimestamp: new Date(now - 7 * oneDay), // started 7 days ago
      endTimestamp: new Date(now + 10 * oneDay), // will end in 10 days
      maxRedemptions: 20,
      redemptionsCount: 5,
      ...customProps,
    },
  });
};

/**
 * Add a new Coupon to DB. Link a specific campaign using custom properties.
 * @param db
 * @param customProps
 * @returns
 */
export const addCoupon = (
  db: DatabaseClient,
  customProps: Record<string, any> = {},
) => {
  const now = Date.now();

  return db.coupon.create({
    data: {
      // id: 1,   // omit id, will be autoincremented
      code: `coupon-${now}`,
      status: Status.Available,
      expirationTimestamp: new Date(now + 10 * oneDay), // will expire in 10 days
      maxRedemptions: 10,
      redemptionsCount: 5,
      campaignId: 1,
      ...customProps,
    },
  });
};
