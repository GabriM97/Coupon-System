import { Request, Response } from "express";
import CouponsRepository from "../repositories/CouponsRepository.js";
import { ApiResponse } from "../responses/ApiResponse.js";
import { Campaign, Coupon, Status } from "../generated/prisma/client.js";
import CampaignRepository from "../repositories/CampaignRepository.js";
import { ApiErrorResponse } from "../responses/ApiErrorResponse.js";
import CustomError from "../errors/CustomError.js";

class CouponsController {
  constructor(
    private couponRepository: CouponsRepository,
    private campaignRepository: CampaignRepository,
  ) {}

  /**
   * Returns all coupons paginated.
   * @param req
   * @param res
   */
  public getAllCoupons = async (req: Request, res: Response): Promise<void> => {
    const { page, pageSize } = req.validated.query as {
      page: number;
      pageSize: number;
    };

    const coupons: Coupon[] = await this.couponRepository.getAll(
      page,
      pageSize,
    );

    const response = new ApiResponse<Coupon>(coupons);
    response.page = page;
    response.limit = pageSize;

    res.status(200).json(response);
  };

  /**
   * Create a new valid Campaign and add a new Coupon.
   * @param req
   * @param res
   * @returns
   */
  public createCoupon = async (req: Request, res: Response): Promise<void> => {
    const { coupon, campaign } = req.validated.body as {
      coupon: {
        code: string;
        expirationTimestamp: string;
        maxRedemptions?: number;
      };
      campaign:
        | { id: number }
        | {
            name: string;
            description?: string;
            status: Status;
            startTimestamp: string;
            endTimestamp: string;
            maxRedemptions?: number;
          };
    };
    const now = new Date();

    let storedCampaign: Campaign | null;

    if ("id" in campaign) {
      storedCampaign = await this.campaignRepository.getById(campaign.id);

      if (storedCampaign === null) {
        res
          .status(404)
          .json(
            new ApiErrorResponse(404, `Campaign ${campaign.id} not found.`),
          );
        return;
      }
    } else {
      const endTimestamp = new Date(campaign.endTimestamp);
      const startTimestamp = new Date(campaign.startTimestamp);

      if (endTimestamp < now || endTimestamp < startTimestamp) {
        res
          .status(422)
          .json(
            new ApiErrorResponse(
              422,
              "Campaign must be valid. Update validity period or status value.",
            ),
          );
        return;
      }

      storedCampaign = await this.campaignRepository.create(campaign);
    }

    // check if coupon already exists
    let storedCoupon = await this.couponRepository.getByCode(coupon.code);
    if (storedCoupon !== null) {
      res
        .status(409)
        .json(
          new ApiErrorResponse(409, `Coupon ${coupon.code} already exists.`),
        );

      return;
    }

    const expirationTimestamp = new Date(coupon.expirationTimestamp);
    if (expirationTimestamp <= now) {
      res
        .status(422)
        .json(
          new ApiErrorResponse(
            422,
            "Coupon must be valid. Update expiry date.",
          ),
        );
      return;
    }

    storedCoupon = await this.couponRepository.create({
      ...coupon,
      campaignId: storedCampaign.id,
    });

    res.status(201).json(new ApiResponse<Coupon>(storedCoupon));
  };

  /**
   * Redeeam a Coupon for a user.
   * @param req
   * @param res
   * @returns
   */
  public redeemCoupon = async (req: Request, res: Response): Promise<void> => {
    const { code } = req.validated.params as { code: string };

    try {
      await this.couponRepository.redeemByCode(code, req.user);
    } catch (error) {
      if (error instanceof CustomError) {
        res
          .status(error.code)
          .json(new ApiErrorResponse(error.code, error.message));
        return;
      }

      res
        .status(409)
        .json(
          new ApiErrorResponse(
            409,
            `Cannot redeem coupon ${code} at the moment. Try again.`,
          ),
        );
      return;
    }

    res.status(200).json(new ApiResponse<null>());
  };
}

export default CouponsController;
