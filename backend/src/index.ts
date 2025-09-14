import "reflect-metadata";
import express from "express";
import { AppDataSource } from "./data-source";
import { setupRoutes } from "./routers/index.routes";

const app = express();
app.use(express.json());

setupRoutes(app);

const PORT = process.env.PORT
AppDataSource.initialize()
  .then(() => {
    console.log("✅ Database connected");

    app.listen(PORT, () => {
      console.log(`🚀 Server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ Error during Data Source initialization:", err);
  });
