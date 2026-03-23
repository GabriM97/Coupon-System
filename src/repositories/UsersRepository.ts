import { DatabaseClient } from "../database/DatabaseClient.js";
import { Role, User } from "../generated/prisma/client.js";

class UsersRepository {
  private db: DatabaseClient;

  constructor(db: DatabaseClient) {
    this.db = db;
  }

  /**
   * Get users by id
   * @param id
   * @returns
   */
  public async getById(id: number): Promise<User | null> {
    const user: User | null = await this.db.user.findUnique({
      where: { id },
    });

    if (!user) {
      return null;
    }

    return user;
  }

  /**
   * Create a user
   * @param email
   * @returns
   */
  public async create(email: string, role: Role): Promise<User> {
    return this.db.user.create({ data: { email, role } });
  }
}

export default UsersRepository;
