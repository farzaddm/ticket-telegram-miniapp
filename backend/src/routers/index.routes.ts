import { Express } from "express";
import appRouter from "./app.routes";
import userRouter from "./user.routes";
import webhookRouter from "./webhook.routes";

export function setupRoutes(app: Express) {
  app.use("/api/app", appRouter);
  app.use("/api/user", userRouter);
  app.use("/api/webhook", webhookRouter);
}