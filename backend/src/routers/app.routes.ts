import express from "express";
import { AppController } from "../controllers/app.controller";

const router = express.Router();

router.post("/launch", AppController.launchApp);
router.get("/leaderboard", AppController.getLeaderboard);

export default router;
