import express from "express";
import { AppController } from "../controllers/app.controller";

const router = express.Router();
/**
 * @swagger
 * tags:
 *   name: App
 *   description: App launch and leaderboard APIs
 */

/**
 * @swagger
 * /api/app/launch:
 *   post:
 *     summary: Launch the app and register user if not exists
 *     tags: [App]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               telegramId:
 *                 type: string
 *                 example: "123456789"
 *               firstName:
 *                 type: string
 *                 example: "John"
 *               lastName:
 *                 type: string
 *                 example: "Doe"
 *               username:
 *                 type: string
 *                 example: "johndoe"
 *     responses:
 *       200:
 *         description: User successfully registered or already exists
 *       403:
 *         description: Invalid Telegram data
 *       500:
 *         description: Internal server error
 */
router.post("/launch", AppController.launchApp);

/**
 * @swagger
 * /api/app/leaderboard:
 *   get:
 *     summary: Get leaderboard based on type
 *     tags: [App]
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [wales, referrals, live]
 *         required: true
 *         description: Leaderboard type (wales = top buyers, referrals = top inviters, live = most active)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           example: 10
 *         required: false
 *         description: Number of records to return
 *     responses:
 *       200:
 *         description: Leaderboard data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 type:
 *                   type: string
 *                   example: "wales"
 *                 leaderboard:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       telegramId:
 *                         type: string
 *                       firstName:
 *                         type: string
 *                       lastName:
 *                         type: string
 *                       username:
 *                         type: string
 *                       totalTicketsBought:
 *                         type: number
 *                       referralsCount:
 *                         type: number
 *                       yellowTickets:
 *                         type: number
 *       400:
 *         description: Invalid leaderboard type
 *       500:
 *         description: Internal server error
 */
router.get("/leaderboard/:telegramId", AppController.getLeaderboard);

export default router;
