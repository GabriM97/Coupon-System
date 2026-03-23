import { Request, Response, NextFunction } from "express";
import { ApiErrorResponse } from "../responses/ApiErrorResponse.js";
import { GenericErrorResponse } from "../responses/GenericErrorResponse.js";

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (err instanceof ApiErrorResponse) {
    res.status(err.code).json(err);
    return;
  }

  console.error(err);

  res.status(500).json(new GenericErrorResponse());
};
