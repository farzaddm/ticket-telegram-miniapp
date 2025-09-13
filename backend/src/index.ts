import "reflect-metadata";
import express from "express";
import { AppDataSource } from "./data-source";

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Hello, Tournament Backend 🚀");
});

AppDataSource.initialize()
  .then(() => {
    console.log("✅ Database connected");

    app.listen(3000, () => {
      console.log("🚀 Server running at http://localhost:3000");
    });
  })
  .catch((err) => {
    console.error("❌ Error during Data Source initialization:", err);
  });
