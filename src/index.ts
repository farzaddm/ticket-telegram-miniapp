import "reflect-metadata";
import express from "express";
import { AppDataSource } from "./data-source";
import { setupRoutes } from "./routers/index.routes";
import morgan from "morgan";
import logger from "./utils/logger";
import helmet from "helmet";
import dotenv from "dotenv";
import { setupSwagger } from "./utils/swagger";
import { checkForTournament } from "./utils/tournamentChecker";
import cron from "node-cron";
import cors from "cors";
import path from "path";
dotenv.config();

const app = express();
app.use("/pictures", express.static(path.join(__dirname, "..", "pictures")));
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT","PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);
console.log(path.join(__dirname, "..", "pictures"));

setupRoutes(app);
setupSwagger(app);

const PORT = process.env.PORT || 3000;
AppDataSource.initialize()
  .then(() => {
    logger.info("Database connected...");
    app.listen(PORT, () => {
      logger.info(`🚀 Server running at http://localhost:${PORT}`);
    });


    // Schedule to run every day at 2:10 AM
    cron.schedule("55 11 * * *", async () => {
      logger.info("✅ Cron job triggered")
      await checkForTournament();
    });
  })
  .catch((err) => {
    logger.error("❌ Error during Data Source initialization:", err);
  });
