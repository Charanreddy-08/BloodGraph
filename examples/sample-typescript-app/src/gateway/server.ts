import express from "express";
import { router } from "./routes";
import { authMiddleware } from "../auth";
import { logger } from "@shared/logger";

export function startServer(port: number): void {
  const app = express();
  app.use(authMiddleware);
  app.use("/api", router);
  app.listen(port, () => logger.info(`gateway listening on ${port}`));
}
