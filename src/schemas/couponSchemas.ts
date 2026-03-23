import { z } from "zod";

export const getAllCouponsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().optional().default(10),
});

const existingCampaignSchema = z.object({
  id: z.number().int().positive(),
});

const newCampaignSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  status: z.literal("Available"),
  startTimestamp: z.iso.datetime(),
  endTimestamp: z.iso.datetime(),
  maxRedemptions: z.number().int().positive().optional(),
});

export const createCouponBodySchema = z.object({
  coupon: z.object({
    code: z.string().min(1),
    expirationTimestamp: z.iso.datetime(),
    maxRedemptions: z.number().int().positive().optional(),
  }),
  campaign: z.union([existingCampaignSchema, newCampaignSchema]),
});

export const redeemCouponParamsSchema = z.object({
  code: z.string().min(1),
});
