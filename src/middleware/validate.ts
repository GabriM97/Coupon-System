import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { ApiErrorResponse } from "../responses/ApiErrorResponse.js";

declare global {
  namespace Express {
    interface Request {
      validated: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

type ValidationReqProps = "body" | "query" | "params";

type ValidationConfig = Partial<Record<ValidationReqProps, z.ZodType>>;

export const validate = (config: ValidationConfig) => {
  return (req: Request, res: Response, next: NextFunction) => {
    req.validated = req.validated ?? {};

    for (const [target, schema] of Object.entries(config) as [
      ValidationReqProps,
      z.ZodType,
    ][]) {
      const result = schema.safeParse(req[target]);

      if (!result.success) {
        res
          .status(400)
          .json(new ApiErrorResponse(400, z.prettifyError(result.error)));
        return;
      }

      req.validated[target] = result.data;
    }

    next();
  };
};
