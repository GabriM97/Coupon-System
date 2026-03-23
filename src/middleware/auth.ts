import { Request, Response, NextFunction } from "express";
import { ApiErrorResponse } from "../responses/ApiErrorResponse.js";
import UsersRepository from "../repositories/UsersRepository.js";
import { User } from "../generated/prisma/client.js";
import { DatabaseClient } from "../database/DatabaseClient.js";

declare global {
  namespace Express {
    interface Request {
      user: User;
    }
  }
}

/**
 * Basic auth on user id and set User instance
 * @param db
 * @returns
 */
export const auth = (db: DatabaseClient) => {
  const repository = new UsersRepository(db);

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.headers["x-user-id"];

      if (!userId) {
        next(new ApiErrorResponse(401, "Missing x-user-id header."));
        return;
      }

      const id = Number(userId);

      if (isNaN(id)) {
        next(new ApiErrorResponse(401, "Invalid x-user-id header."));
        return;
      }

      const user = await repository.getById(id);

      if (user === null) {
        next(new ApiErrorResponse(404, `User ${id} not found.`));
        return;
      }

      req.user = user;

      next();
    } catch (error) {
      next(error);
    }
  };
};
