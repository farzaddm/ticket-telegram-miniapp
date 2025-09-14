import express from "express";
import { AppController } from "../controllers/app.controller";

const router = express.Router();

router.post("/launch", AppController.launchApp);

export default router;
