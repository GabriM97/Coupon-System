import { Request, Response, NextFunction } from "express";
import { Role } from "../generated/prisma/client.js";
import { ApiErrorResponse } from "../responses/ApiErrorResponse.js";

export const requireRole = (...roles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes(req.user.role)) {
      next(new ApiErrorResponse(403, "User not allowed."));
      return;
    }

    next();
  };
};
