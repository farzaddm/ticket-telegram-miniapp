import express from "express";
import { WebhookController } from "../controllers/webhook.controller";

const router = express.Router();

router.post("/telegram/:secret", WebhookController.handleTelegramWebhook);

export default router;