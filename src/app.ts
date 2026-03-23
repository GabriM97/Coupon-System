import express from "express";
import { getCouponsRouter } from "./routes/CouponsRoute.js";
import { logger } from "./middleware/logger.js";
import { auth } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { DatabaseClient } from "./database/DatabaseClient.js";

export const createApp = (
  dbClient: DatabaseClient,
  logging: boolean = true,
) => {
  const app = express();

  // middlewares
  app.use(express.json());
  app.use(auth(dbClient));

  if (logging) {
    app.use(logger);
  }

  // app routes
  app.use("/api/coupons", getCouponsRouter(dbClient));

  // error handling
  app.use(errorHandler);

  return app;
};
