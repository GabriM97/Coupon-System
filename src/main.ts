import "dotenv/config";
import { createApp } from "./app.js";
import { DatabaseClient } from "./database/DatabaseClient.js";

const defaultPort = 8080;

const dbClient = new DatabaseClient();

const app = createApp(dbClient);

app.listen(process.env.PORT || defaultPort, () =>
  console.log(`Listening on port ${process.env.PORT} ...`),
);
