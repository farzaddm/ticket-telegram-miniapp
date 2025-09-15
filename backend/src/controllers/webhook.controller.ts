import { Request, Response } from "express";
import { AppDataSource } from "../data-source";
import { Purchase, PurchaseStatus } from "../entities/purchase.entity";
import { User } from "../entities/user.entity";
import logger from "../utils/logger";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";

const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;

export class WebhookController {
  static async handleTelegramWebhook(req: Request, res: Response) {
    // 1. Security Check: Verify the secret token from the webhook header.
    const secretToken = req.headers["x-telegram-bot-api-secret-token"];
    if (secretToken !== WEBHOOK_SECRET) {
      return res.status(403).send("Forbidden");
    }

    const update = req.body;

    if (update.message?.successful_payment) {
      const { invoice_payload } = update.message.successful_payment;
      const purchaseId = invoice_payload;
      logger.info(`[STARS_WEBHOOK] Received payment for purchase ID: ${purchaseId}`);

      const queryRunner = AppDataSource.createQueryRunner();
      await queryRunner.connect();
      await queryRunner.startTransaction();

      try {
        const purchaseRepo = queryRunner.manager.getRepository(Purchase);
        const userRepo = queryRunner.manager.getRepository(User);
        const tourRepo = AppDataSource.getRepository(Tournament);

        // 2. Find and update the ticket in an atomic operation.
        // Use a lock to prevent race conditions on the ticket status.
        const purchase = await purchaseRepo
          .createQueryBuilder("purchase")
          .where("purchase.id = :id", { id: purchaseId })
          .setLock("pessimistic_write")
          .getOne();

        // 3. Idempotency Check: Only process if the ticket is still pending.
        if (purchase && purchase.status === PurchaseStatus.PENDING) {
          purchase.status = PurchaseStatus.PAID;
          await purchaseRepo.save(purchase);

          const user = await userRepo.findOne({ where: { telegramId: purchase.user.telegramId } });
          const currentTournament = await tourRepo.findOne({
            where: { status: tournamentStatus.ACTIVE },
          });
          
          if (user) {
            user.yellowTickets += purchase.ticketCount;
            user.totalTicketsBought += purchase.ticketCount;
            currentTournament!.ticketsSold += purchase.ticketCount;
            await tourRepo.save(currentTournament!);
            await userRepo.save(user);
          }

          logger.info(`[STARS_WEBHOOK] Purchase ${purchaseId} marked as PAID and user ${user?.username} updated.`);
          await queryRunner.commitTransaction();
        } else {
          logger.warning(`[STARS_WEBHOOK] Webhook ignored: Purchase ${purchaseId} not found or already processed.`);
          await queryRunner.rollbackTransaction();
        }
      } catch (error) {
        await queryRunner.rollbackTransaction();
        logger.error(`[STARS_WEBHOOK] Error processing payment for purchase ID ${purchaseId}: ${error}`);
      } finally {
        await queryRunner.release();
      }
    }

    // 4. Acknowledge the webhook. Telegram expects a 200 OK response.
    res.sendStatus(200);
  }
}