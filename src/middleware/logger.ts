import { Request, Response, NextFunction } from "express";

/**
 * Middleware for logging ingress requests.
 * @param req
 * @param res
 * @param next
 */
export const logger = (req: Request, res: Response, next: NextFunction) => {
  console.log(
    `[${Date.now()} | user_id: ${req.user.id}] ${req.method} ${req.url}`,
  );

  next();
};
