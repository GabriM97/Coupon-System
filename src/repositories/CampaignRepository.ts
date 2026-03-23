import { DatabaseClient } from "../database/DatabaseClient.js";
import { Campaign, Prisma } from "../generated/prisma/client.js";

class CampaignRepository {
  constructor(private db: DatabaseClient) {}

  /**
   * Returns a Campaign by ID.
   * @param id
   * @returns
   */
  public async getById(id: number): Promise<Campaign | null> {
    const campaign: Campaign | null = await this.db.campaign.findUnique({
      where: { id },
      include: { coupons: true },
    });

    if (!campaign) {
      return null;
    }

    return campaign;
  }

  /**
   * Create a new campaing based on the passed data.
   * @param campaign
   * @returns
   */
  public async create(campaign: Prisma.CampaignUncheckedCreateInput): Promise<Campaign> {
    return await this.db.campaign.create({ data: campaign });
  }
}

export default CampaignRepository;
