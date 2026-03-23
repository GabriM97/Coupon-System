import { assert, describe, expect } from "vitest";
import { Role } from "../../generated/prisma/client.ts";
import { addCampaign, addCoupon, addUser, test } from "./integration.setup.ts";
import { createApp } from "../../app.ts";
import { Express } from "express";
import request from "supertest";

describe("coupon redemption", () => {
  let app: Express;

  test.beforeEach(async ({ db }) => {
    app = createApp(db, false);
  });

  test("user can redeem coupon", async ({ db }) => {
    const campaign = await addCampaign(db);
    const coupon = await addCoupon(db, { campaignId: campaign.id });
    const user = await addUser(db);

    const campaingRedemptionCountBefore = campaign.redemptionsCount;
    const couponRedemptionCountBefore = coupon.redemptionsCount;

    // make sure user didn't redeem coupon yet
    assert.isNull(
      await db.redemption.findFirst({
        where: { couponId: coupon.id, userId: user.id },
      }),
    );

    // run redeem request for user
    const res = await request(app)
      .post(`/api/coupons/${coupon.code}/redeem`)
      .set("x-user-id", String(user.id))
      .expect(200);
    assert.isTrue(res.body.success);

    // assert user reedeemed the coupon
    assert.isNotNull(
      await db.redemption.findFirst({
        where: { couponId: coupon.id, userId: user.id },
      }),
    );

    // get fresh campaign instance and assert redemption count increased by 1
    const campaignAfter = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    expect(campaignAfter?.redemptionsCount).toEqual(
      campaingRedemptionCountBefore + 1,
    );

    // get fresh coupon instance and assert redemption count increased by 1
    const couponAfter = await db.coupon.findUnique({
      where: { id: coupon.id },
    });
    expect(couponAfter?.redemptionsCount).toEqual(
      couponRedemptionCountBefore + 1,
    );
  });

  test("user cannot redeem coupon twice", async ({ db }) => {
    const campaign = await addCampaign(db);
    const coupon = await addCoupon(db, { campaignId: campaign.id });
    const user = await addUser(db);

    // run first redeem request for user
    const res1 = await request(app)
      .post(`/api/coupons/${coupon.code}/redeem`)
      .set("x-user-id", String(user.id))
      .expect(200);

    // assert user reedeemed the coupon once
    const redemptionsAfterOne = await db.redemption.findMany({
      where: { couponId: coupon.id, userId: user.id },
    });
    expect(redemptionsAfterOne).toHaveLength(1);

    // get campaign and coupon instances before the second call
    const campaingAfterOne = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    const couponAfterOne = await db.coupon.findUnique({
      where: { id: coupon.id },
    });

    // run second redeem request for user on the same coupon
    const res2 = await request(app)
      .post(`/api/coupons/${coupon.code}/redeem`)
      .set("x-user-id", String(user.id))
      .expect(409);
    assert.isFalse(res2.body.success);
    expect(res2.body.message).includes("already redeemed");

    // assert user reedeemed the coupon once
    const redemptionsAfterTwo = await db.redemption.findMany({
      where: { couponId: coupon.id, userId: user.id },
    });
    expect(redemptionsAfterTwo).toHaveLength(1);
    expect(redemptionsAfterOne.at(0)?.id).equal(redemptionsAfterTwo.at(0)?.id);

    // get campaign and coupon instances after the second call
    // and make sure redemption counts did not increment
    const campaingAfterTwo = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    const couponAfterTwo = await db.coupon.findUnique({
      where: { id: coupon.id },
    });
    expect(campaingAfterTwo?.redemptionsCount).toEqual(
      campaingAfterOne?.redemptionsCount,
    );
    expect(couponAfterTwo?.redemptionsCount).toEqual(
      couponAfterOne?.redemptionsCount,
    );
  });

  test("cannot redeem expired coupon", async ({ db }) => {
    const expiredTimestamp = new Date(Date.now() - 1000); // 1 sec ago

    const campaign = await addCampaign(db);
    const coupon = await addCoupon(db, {
      expirationTimestamp: expiredTimestamp,
      campaignId: campaign.id,
    });
    const user = await addUser(db);

    // assert user never reedeemed the coupon before
    const redemptionBefore = await db.redemption.findFirst({
      where: { couponId: coupon.id, userId: user.id },
    });
    assert.isNull(redemptionBefore);

    const couponBefore = coupon;
    const campaignBefore = campaign;

    // run redeem request for user
    const res = await request(app)
      .post(`/api/coupons/${coupon.code}/redeem`)
      .set("x-user-id", String(user.id))
      .expect(404);

    assert.isFalse(res.body.success);
    expect(res.body.message).includes("not valid");

    // confirm user has not been able to redeem the coupon
    const redemptionAfter = await db.redemption.findFirst({
      where: { couponId: coupon.id, userId: user.id },
    });
    assert.isNull(redemptionAfter);

    // make sure redemption count didn't increment for campaign and coupon
    const couponAfter = await db.coupon.findUnique({
      where: { id: coupon.id },
    });
    const campaignAfter = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    expect(couponAfter?.redemptionsCount).toEqual(
      couponBefore?.redemptionsCount,
    );
    expect(campaignAfter?.redemptionsCount).toEqual(
      campaignBefore?.redemptionsCount,
    );
  });

  test("cannot redeem coupon of expired campaign", async ({ db }) => {
    const expiredTimestamp = new Date(Date.now() - 1000); // 1 sec ago

    const campaign = await addCampaign(db, { endTimestamp: expiredTimestamp });
    const coupon = await addCoupon(db, { campaignId: campaign.id });
    const user = await addUser(db);

    const couponBefore = coupon;
    const campaignBefore = campaign;

    // run redeem request for user
    const res = await request(app)
      .post(`/api/coupons/${coupon.code}/redeem`)
      .set("x-user-id", String(user.id))
      .expect(404);

    assert.isFalse(res.body.success);
    expect(res.body.message).includes("not valid");

    // confirm user has not been able to redeem the coupon
    const redemption = await db.redemption.findFirst({
      where: { couponId: coupon.id, userId: user.id },
    });
    assert.isNull(redemption);

    // make sure redemption count didn't increment for campaign and coupon
    const couponAfter = await db.coupon.findUnique({
      where: { id: coupon.id },
    });
    const campaignAfter = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    expect(couponAfter?.redemptionsCount).toEqual(
      couponBefore?.redemptionsCount,
    );
    expect(campaignAfter?.redemptionsCount).toEqual(
      campaignBefore?.redemptionsCount,
    );
  });

  test("cannot redeem coupon with max redemptions", async ({ db }) => {
    const campaign = await addCampaign(db);
    const coupon = await addCoupon(db, {
      campaignId: campaign.id,
      maxRedemptions: 5,
      redemptionsCount: 5,
    });
    const user = await addUser(db);

    const couponBefore = coupon;
    const campaignBefore = campaign;

    // run redeem request for user
    const res = await request(app)
      .post(`/api/coupons/${coupon.code}/redeem`)
      .set("x-user-id", String(user.id))
      .expect(422);

    assert.isFalse(res.body.success);
    expect(res.body.message).includes("max redemption limit");

    // confirm user has not been able to redeem the coupon
    const redemption = await db.redemption.findFirst({
      where: { couponId: coupon.id, userId: user.id },
    });
    assert.isNull(redemption);

    // make sure redemption count didn't increment for campaign and coupon
    const couponAfter = await db.coupon.findUnique({
      where: { id: coupon.id },
    });
    const campaignAfter = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    expect(couponAfter?.redemptionsCount).toEqual(
      couponBefore?.redemptionsCount,
    );
    expect(campaignAfter?.redemptionsCount).toEqual(
      campaignBefore?.redemptionsCount,
    );
  });

  test("cannot redeem coupon of campaign with max redemptions", async ({
    db,
  }) => {
    const campaign = await addCampaign(db, {
      maxRedemptions: 15,
      redemptionsCount: 15,
    });
    const coupon = await addCoupon(db, { campaignId: campaign.id });
    const user = await addUser(db);

    const couponBefore = coupon;
    const campaignBefore = campaign;

    // run redeem request for user
    const res = await request(app)
      .post(`/api/coupons/${coupon.code}/redeem`)
      .set("x-user-id", String(user.id))
      .expect(422);

    assert.isFalse(res.body.success);
    expect(res.body.message).includes("max redemption limit");

    // confirm user has not been able to redeem the coupon
    const redemption = await db.redemption.findFirst({
      where: { couponId: coupon.id, userId: user.id },
    });
    assert.isNull(redemption);

    // make sure redemption count didn't increment for campaign and coupon
    const couponAfter = await db.coupon.findUnique({
      where: { id: coupon.id },
    });
    const campaignAfter = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    expect(couponAfter?.redemptionsCount).toEqual(
      couponBefore?.redemptionsCount,
    );
    expect(campaignAfter?.redemptionsCount).toEqual(
      campaignBefore?.redemptionsCount,
    );
  });

  test("concurrency same user on same coupon", async ({ db }) => {
    const campaign = await addCampaign(db);
    const coupon = await addCoupon(db, { campaignId: campaign.id });
    const user = await addUser(db);

    const parallel = 100;

    // assert user never reedeemed the coupon before
    const redemptionBefore = await db.redemption.findFirst({
      where: { couponId: coupon.id, userId: user.id },
    });
    assert.isNull(redemptionBefore);

    const couponBefore = coupon;
    const campaignBefore = campaign;

    const redeemRequest = () =>
      request(app)
        .post(`/api/coupons/${coupon.code}/redeem`)
        .set("x-user-id", String(user.id));

    // fire n parallel request
    const results = await Promise.all(
      Array.from({ length: parallel }, redeemRequest),
    );

    // make sure only 1 was successful and n-1 unsuccessful
    expect(results.filter((res) => res.status === 200)).toHaveLength(1);
    expect(results.filter((res) => res.status !== 200)).toHaveLength(
      parallel - 1,
    );

    // confirm user has been able to redeem the coupon only once
    const redemptionsAfter = await db.redemption.findMany({
      where: { couponId: coupon.id, userId: user.id },
    });
    expect(redemptionsAfter).toHaveLength(1);

    // make sure redemption count was increment by 1
    const couponAfter = await db.coupon.findUnique({
      where: { id: coupon.id },
    });
    const campaignAfter = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    expect(couponAfter?.redemptionsCount).toEqual(
      couponBefore?.redemptionsCount + 1,
    );
    expect(campaignAfter?.redemptionsCount).toEqual(
      campaignBefore?.redemptionsCount + 1,
    );
  });

  test("concurrency different users on same coupon", async ({ db }) => {
    const campaign = await addCampaign(db);

    const maxRedemptions = 5;
    const redemptionsCount = 0;
    const redemptionsLeft = maxRedemptions - redemptionsCount;

    const coupon = await addCoupon(db, {
      campaignId: campaign.id,
      maxRedemptions,
      redemptionsCount,
    });

    const parallel = 100;

    // create n different users
    const users = await Promise.all(
      Array.from(
        { length: parallel },
        async (val, idx) =>
          await addUser(db, { email: `test+${idx}@test.com` }),
      ),
    );

    // assert users never reedeemed the coupon before
    const redemptionsBefore = await db.redemption.findMany({
      where: {
        couponId: coupon.id,
        userId: { in: users.map((user) => user.id) },
      },
    });
    expect(redemptionsBefore).toHaveLength(0);

    const couponBefore = coupon;
    const campaignBefore = campaign;

    const redeemRequest = (userId: number) =>
      request(app)
        .post(`/api/coupons/${coupon.code}/redeem`)
        .set("x-user-id", String(userId));

    // fire n parallel redemption requests
    const results = await Promise.all(
      users.map((user) => redeemRequest(user.id)),
    );

    // make sure only the redemptionsLeft were successful and the rest unsuccessful
    expect(results.filter((res) => res.status === 200)).toHaveLength(
      redemptionsLeft,
    );
    expect(results.filter((res) => res.status !== 200)).toHaveLength(
      parallel - redemptionsLeft,
    );

    // confirm amount of users that have been able to redeem the coupon
    const redemptionsAfter = await db.redemption.findMany({
      where: {
        couponId: coupon.id,
        userId: { in: users.map((user) => user.id) },
      },
    });
    expect(redemptionsAfter).toHaveLength(redemptionsLeft);

    // make sure redemption count was increment by redemptionsLeft
    const couponAfter = await db.coupon.findUnique({
      where: { id: coupon.id },
    });
    const campaignAfter = await db.campaign.findUnique({
      where: { id: campaign.id },
    });
    expect(couponAfter?.redemptionsCount).toEqual(
      couponBefore?.redemptionsCount + redemptionsLeft,
    );
    expect(campaignAfter?.redemptionsCount).toEqual(
      campaignBefore?.redemptionsCount + redemptionsLeft,
    );
  });
});

describe("coupon validation", () => {
  let app: Express;

  test.beforeEach(async ({ db }) => {
    app = createApp(db, false);
  });

  test("get coupons rejects invalid page query param", async ({ db }) => {
    const admin = await addUser(db, { role: Role.Admin });

    const res = await request(app)
      .get("/api/coupons?page=-1")
      .set("x-user-id", String(admin.id))
      .expect(400);

    assert.isFalse(res.body.success);
  });

  test("get coupons applies defaults when query params omitted", async ({
    db,
  }) => {
    const admin = await addUser(db, { role: Role.Admin });

    const res = await request(app)
      .get("/api/coupons")
      .set("x-user-id", String(admin.id))
      .expect(200);

    assert.isTrue(res.body.success);
    expect(res.body.pagination.page).toEqual(1);
    expect(res.body.pagination.limit).toEqual(10);
  });

  test("create coupon rejects missing body", async ({ db }) => {
    const admin = await addUser(db, { role: Role.Admin });

    const res = await request(app)
      .post("/api/coupons")
      .set("x-user-id", String(admin.id))
      .send({})
      .expect(400);

    assert.isFalse(res.body.success);
  });

  test("create coupon rejects invalid coupon fields", async ({ db }) => {
    const admin = await addUser(db, { role: Role.Admin });

    const res = await request(app)
      .post("/api/coupons")
      .set("x-user-id", String(admin.id))
      .send({
        coupon: { code: "", expirationTimestamp: "not-a-date" },
        campaign: { id: 1 },
      })
      .expect(400);

    assert.isFalse(res.body.success);
  });

  test("create coupon rejects new campaign with invalid status", async ({
    db,
  }) => {
    const admin = await addUser(db, { role: Role.Admin });
    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const res = await request(app)
      .post("/api/coupons")
      .set("x-user-id", String(admin.id))
      .send({
        coupon: { code: "VALID-CODE", expirationTimestamp: future },
        campaign: {
          name: "test",
          status: "NotAvailable",
          startTimestamp: new Date().toISOString(),
          endTimestamp: future,
        },
      })
      .expect(400);

    assert.isFalse(res.body.success);
  });

  test("reedem coupon rejects empty code", async ({ db }) => {
    const user = await addUser(db);

    const res = await request(app)
      .post("/api/coupons/%20/redeem")
      .set("x-user-id", String(user.id));

    // 400 from Zod, 404 from Express
    expect([400, 404]).toContain(res.status);
  });

  test("create coupon accepts valid body with existing campaign", async ({
    db,
  }) => {
    const admin = await addUser(db, { role: Role.Admin });
    const campaign = await addCampaign(db);
    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const res = await request(app)
      .post("/api/coupons")
      .set("x-user-id", String(admin.id))
      .send({
        coupon: { code: "NEWCODE-123", expirationTimestamp: future },
        campaign: { id: campaign.id },
      })
      .expect(201);

    assert.isTrue(res.body.success);
    expect(res.body.data.code).toEqual("NEWCODE-123");
  });

  test("create coupon accepts valid body with new campaign", async ({ db }) => {
    const admin = await addUser(db, { role: Role.Admin });
    const now = new Date();
    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const res = await request(app)
      .post("/api/coupons")
      .set("x-user-id", String(admin.id))
      .send({
        coupon: { code: "NEWCODE-456", expirationTimestamp: future },
        campaign: {
          name: "New Campaign",
          description: "Test",
          status: "Available",
          startTimestamp: now.toISOString(),
          endTimestamp: future,
        },
      })
      .expect(201);

    assert.isTrue(res.body.success);
    expect(res.body.data.code).toEqual("NEWCODE-456");
  });
});
