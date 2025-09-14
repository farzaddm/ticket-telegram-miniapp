import "reflect-metadata";
import express from "express";
import { AppDataSource } from "./data-source";
import { setupRoutes } from "./routers/index.routes";
import morgan from "morgan";
import logger from "./utils/logger";
import helmet from "helmet";
import dotenv from "dotenv";
import { setupSwagger } from "./utils/swagger";
dotenv.config();

const app = express();
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());

setupRoutes(app);
setupSwagger(app);

const PORT = process.env.PORT || 3000;
AppDataSource.initialize()
  .then(() => {
    logger.info("Database connected...");
    app.listen(PORT, () => {
      logger.info(`🚀 Server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    logger.error("❌ Error during Data Source initialization:", err);
  });
