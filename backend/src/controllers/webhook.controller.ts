import { Request, Response } from "express";
import { AppDataSource } from "../data-source";
import { Ticket, TicketStatus } from "../entities/ticket.entity";
import { User } from "../entities/user.entity";
import logger from "../utils/logger";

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
      const ticketId = parseInt(invoice_payload);
      logger.info(`[STARS_WEBHOOK] Received payment for ticket ID: ${ticketId}`);

      const queryRunner = AppDataSource.createQueryRunner();
      await queryRunner.connect();
      await queryRunner.startTransaction();

      try {
        const ticketRepo = queryRunner.manager.getRepository(Ticket);
        const userRepo = queryRunner.manager.getRepository(User);

        // 2. Find and update the ticket in an atomic operation.
        // Use a lock to prevent race conditions on the ticket status.
        const ticket = await ticketRepo
          .createQueryBuilder("ticket")
          .where("ticket.id = :id", { id: ticketId })
          .setLock("pessimistic_write")
          .getOne();

        // 3. Idempotency Check: Only process if the ticket is still pending.
        if (ticket && ticket.status === TicketStatus.PENDING) {
          ticket.status = TicketStatus.PAID;
          await ticketRepo.save(ticket);

          const user = await userRepo.findOne({ where: { telegramId: ticket.user.telegramId } });
          if (user) {
            user.yellowTickets += 1;
            user.totalTicketsBought += 1;
            await userRepo.save(user);
          }

          logger.info(`[STARS_WEBHOOK] Ticket ${ticketId} marked as PAID and user ${user?.username} updated.`);
          await queryRunner.commitTransaction();
        } else {
          logger.warning(`[STARS_WEBHOOK] Webhook ignored: Ticket ${ticketId} not found or already processed.`);
          await queryRunner.rollbackTransaction();
        }
      } catch (error) {
        await queryRunner.rollbackTransaction();
        logger.error(`[STARS_WEBHOOK] Error processing payment for ticket ID ${ticketId}: ${error}`);
      } finally {
        await queryRunner.release();
      }
    }

    // 4. Acknowledge the webhook. Telegram expects a 200 OK response.
    res.sendStatus(200);
  }
}