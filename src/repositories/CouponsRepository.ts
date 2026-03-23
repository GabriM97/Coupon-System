import { DatabaseClient } from "../database/DatabaseClient.js";
import CustomError from "../errors/CustomError.js";
import { Prisma, Status, User, Coupon } from "../generated/prisma/client.js";

type ValidCampaignFilter = {
  endTimestamp: { gt: Date };
  status: Status;
  startTimestamp?: { lt: Date }; // optional
};

type ValidCouponFilter = {
  campaign: ValidCampaignFilter;
  OR: [{ expirationTimestamp: { gt: Date } }, { expirationTimestamp: null }];
  status: Status;
};

class CouponsRepository {
  constructor(private db: DatabaseClient) {}

  /**
   * Returns all the coupons. Use page and limit for pagination.
   * @param page
   * @param limit
   * @returns
   */
  public async getAll(page: number = 0, limit: number = 10): Promise<Coupon[]> {
    const validCouponConditions: ValidCouponFilter =
      this.getValidCouponConditions();

    const coupons: Coupon[] = await this.db.coupon.findMany({
      take: limit,
      skip: (page - 1) * limit,
      where: validCouponConditions,
      orderBy: [{ campaign: { startTimestamp: "asc" } }, { code: "asc" }],
      include: { campaign: true },
    });

    // will be an empty array if no coupon is found.
    return coupons;
  }

  /**
   * Returns conditions for a valid campaign.
   * Include start timestamp if it must be started already.
   * @param includeStartTimestamp
   * @returns
   */
  private getValidCampaignConditions(
    includeStartTimestamp: boolean = false,
  ): ValidCampaignFilter {
    const now = new Date();

    let validCampaign: ValidCampaignFilter = {
      endTimestamp: { gt: now },
      status: Status.Available,
    };

    if (includeStartTimestamp) {
      validCampaign.startTimestamp = { lt: now };
    }

    return validCampaign;
  }

  /**
   * Returns conditions for a valid coupon.
   * Include start timestamp if campaign must be started already.
   * @param includeStartTimestamp
   * @returns
   */
  private getValidCouponConditions(
    includeStartTimestamp: boolean = false,
  ): ValidCouponFilter {
    const now = new Date();

    const validCoupon: ValidCouponFilter = {
      campaign: this.getValidCampaignConditions(includeStartTimestamp),
      OR: [{ expirationTimestamp: { gt: now } }, { expirationTimestamp: null }],
      status: Status.Available,
    };

    return validCoupon;
  }

  /**
   * Get a coupon by ID.
   * @param id
   * @returns
   */
  public async getById(id: number): Promise<Coupon | null> {
    const coupon: Coupon | null = await this.db.coupon.findUnique({
      where: { id },
      include: { campaign: true },
    });

    if (!coupon) {
      return null;
    }

    return coupon;
  }

  /**
   * Create a new Coupon based on the passed data.
   * @param coupon
   * @returns
   */
  public async create(coupon: Prisma.CouponUncheckedCreateInput): Promise<Coupon> {
    return this.db.coupon.create({ data: coupon });
  }

  /**
   * Return a Coupon based on its code.
   * Use validOnly to return only valid coupons.
   * @param code
   * @param validOnly
   * @returns
   */
  public async getByCode(
    code: string,
    validOnly: boolean = false,
  ): Promise<Coupon | null> {
    const coupon: Coupon | null = await this.db.coupon.findUnique({
      where: {
        code,
        ...(validOnly ? this.getValidCouponConditions(true) : {}),
      },
      include: { campaign: true },
    });

    if (!coupon) {
      return null;
    }

    return coupon;
  }

  /**
   * Redeem a Coupon for a User. Redemption will be atomic.
   * @param code
   * @param user
   * @returns
   */
  public async redeemByCode(code: string, user: User): Promise<void> {
    return await this.db.$transaction(
      async (transaction) => {
        const coupon = await transaction.coupon.findUnique({
          where: {
            code,
            ...this.getValidCouponConditions(true),
          },
          include: { campaign: true },
        });

        if (!coupon) {
          throw new CustomError(404, `Coupon ${code} not found or not valid.`);
        }

        const campaign = await transaction.campaign.findUnique({
          where: {
            id: coupon.campaignId,

            // no really needed because already included when getting a valid coupon, but "just in case"
            ...this.getValidCampaignConditions(true),
          },
        });

        if (!campaign) {
          throw new CustomError(
            404,
            `Campaign not found or not valid for coupon ${code}.`,
          );
        }

        // check for redemption limits
        if (
          (coupon.maxRedemptions &&
            coupon.redemptionsCount >= coupon.maxRedemptions) ||
          (campaign.maxRedemptions &&
            campaign.redemptionsCount >= campaign.maxRedemptions)
        ) {
          throw new CustomError(
            422,
            `Coupon ${code} or associated Campaign reached max redemption limit.`,
          );
        }

        try {
          // try creating a redempion record
          await transaction.redemption.create({
            data: { userId: user.id, couponId: coupon.id },
          });
        } catch (error) {
          // an error will be returned in case the pair (userId, couponId) already exists because of unique key
          throw new CustomError(
            409,
            `Coupon ${code} already redeemed by user ${user.email}.`,
          );
        }

        // if redemption is successful, increment redemption count for campaing and coupon
        try {
          await transaction.coupon.update({
            where: { id: coupon.id },
            data: { redemptionsCount: { increment: 1 } },
          });

          await transaction.campaign.update({
            where: { id: campaign.id },
            data: { redemptionsCount: { increment: 1 } },
          });
        } catch (error) {
          throw new CustomError(
            500,
            `Error trying to update redemption counts.`,
          );
        }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }
}

export default CouponsRepository;
