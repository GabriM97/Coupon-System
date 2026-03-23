import express, { Router } from "express";
import { Role } from "../generated/prisma/client.js";
import CouponsController from "../controllers/CouponsController.js";
import CouponsRepository from "../repositories/CouponsRepository.js";
import CampaignRepository from "../repositories/CampaignRepository.js";
import { requireRole } from "../middleware/requireRole.js";
import { validate } from "../middleware/validate.js";
import { DatabaseClient } from "../database/DatabaseClient.js";
import {
  getAllCouponsQuerySchema,
  createCouponBodySchema,
  redeemCouponParamsSchema,
} from "../schemas/couponSchemas.js";

/**
 * Create and Return Coupons Router
 * @param db
 * @returns
 */
export const getCouponsRouter = (db: DatabaseClient): Router => {
  const router: Router = express.Router();

  const couponRepository = new CouponsRepository(db);
  const campaignRepository = new CampaignRepository(db);

  // DI Repositories
  const controller = new CouponsController(
    couponRepository,
    campaignRepository,
  );

  router.get(
    "/",
    requireRole(Role.Admin),
    validate({ query: getAllCouponsQuerySchema }),
    controller.getAllCoupons,
  );

  router.post(
    "/",
    requireRole(Role.Admin),
    validate({ body: createCouponBodySchema }),
    controller.createCoupon,
  );

  router.post(
    "/:code/redeem",
    requireRole(Role.Admin, Role.User),
    validate({ params: redeemCouponParamsSchema }),
    controller.redeemCoupon,
  );

  return router;
};
