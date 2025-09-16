import express from "express";
import { UserController } from "../controllers/user.controller";

const router = express.Router();
/**
 * @swagger
 * tags:
 *   name: Tickets
 *   description: Ticket purchase and verification
 */

/**
 * @swagger
 * /api/user/{id}/buy:
 *   get:
 *     summary: Create a payment link to buy a ticket
 *     tags: [Tickets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Telegram user ID
 *       - in: query
 *         name: currency
 *         required: true
 *         schema:
 *           type: string
 *           enum: [stars, ton]
 *         description: Payment currency
 *       - in: query
 *         name: count
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *         description: Number of tickets to buy
 *     responses:
 *       200:
 *         description: Payment link created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 orderId:
 *                   type: string
 *                   example: "1"
 *                 paymentLink:
 *                   type: string
 *                   example: "ton://transfer/EQDxyz...abc?amount=1000000000&text=1"
 *       400:
 *         description: Missing or invalid parameters
 *       404:
 *         description: User or tournament not found
 *       500:
 *         description: Internal server error
 */
router.get("/:id/buy", UserController.buyTicket);

/**
 * @swagger
 * /api/user/verify/{id}:
 *   get:
 *     summary: Verify TON payment for a ticket
 *     tags: [Tickets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Ticket ID
 *     responses:
 *       200:
 *         description: Payment status returned
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   enum: [pending, paid]
 *                   example: "paid"
 *       400:
 *         description: Missing ticket ID
 *       404:
 *         description: Ticket not found
 *       500:
 *         description: Internal server error
 */
router.get("/verify/:id", UserController.verifyTonPayment);

router.post("refund/:telegramId", UserController.refundTicket);

export default router;
