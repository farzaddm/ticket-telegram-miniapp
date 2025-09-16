import { Request, Response } from "express";
import { AppDataSource } from "../data-source";
import { User } from "../entities/user.entity";
import { Purchase, CurrencyType, PurchaseStatus } from "../entities/purchase.entity";
import { PaymentService } from "../services/payment.service";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import logger from "../utils/logger";

const paymentService = new PaymentService();

export class UserController {
  static async buyTicket(req: Request, res: Response) {
    const telegramId = req.params.id;
    const currency = req.query.currency as CurrencyType;
    const ticketCount = parseInt((req.query.count || "1") as string)

    logger.info(`[BUY_TICKET] User ${telegramId} is attempting to buy ticket with currency: ${currency}`);

    if (!telegramId || !currency) {
      logger.warn(`[BUY_TICKET] Missing parameters: telegramId or currency`);
      return res.status(400).json({ message: "Missing parameters" });
    }

    if (currency !== CurrencyType.STARS && currency !== CurrencyType.TON) {
      logger.warn(`[BUY_TICKET] Invalid currency type provided: ${currency}`);
      return res.status(400).json({ message: "Invalid currency type" });
    }

    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const userRepo = queryRunner.manager.getRepository(User);
      const purchaseRepo = queryRunner.manager.getRepository(Purchase);
      const tourRepo = queryRunner.manager.getRepository(Tournament);

      const user = await userRepo.findOne({ where: { telegramId } });
      if (!user) {
        await queryRunner.rollbackTransaction();
        return res.status(404).json({ error: "User not found" });
      }

      const currentTournament = await tourRepo.findOne({
        where: { status: tournamentStatus.ACTIVE },
      });
      if (!currentTournament) {
        await queryRunner.rollbackTransaction();
        return res
          .status(400)
          .json({ message: "There is no active tournament" });
      }

      if (currentTournament.ticketsSold + ticketCount > currentTournament.totalTickets) {
        await queryRunner.rollbackTransaction();
        logger.warn(`[BUY_TICKET] Not enough tickets available. Requested: ${ticketCount}, Available: ${currentTournament.totalTickets - currentTournament.ticketsSold}`);
        return res.status(400).json({ message: "Not enough tickets available" });
      }

      const purchase = purchaseRepo.create({
        user,
        tournament: currentTournament,
        currency,
        ticketCount
      });
      await purchaseRepo.save(purchase);

      const paymentLink = await paymentService.createPaymentLink(
        purchase.id.toString(),
        currency,
        ticketCount
      );

      await queryRunner.commitTransaction();
      logger.info(`[BUY_TICKET] Payment link created for purchase ${purchase.id}: ${paymentLink}`);
      return res.json({ orderId: purchase.id, paymentLink });
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      logger.error(`[BUY_TICKET] Error processing ticket purchase for user ${telegramId}: ${error.message}`);
      return res
        .status(500)
        .json({ error: "Failed to create payment. Please try again." });
    } finally {
      await queryRunner.release();
    }
  }

  static async verifyTonPayment(req: Request, res: Response) {
    const purchaseId = req.params.id;
    logger.info(`[VERIFY_TON_PAYMENT] Verifying payment status for purchase ID: ${purchaseId}`);

    if (!purchaseId) {
      return res.status(400).json({ error: 'Purchase ID is required.' });
    }

    try {
      const purchaseRepo = AppDataSource.getRepository(Purchase);
      const userRepo = AppDataSource.getRepository(User);
      const tourRepo = AppDataSource.getRepository(Tournament);

      const purchase = await purchaseRepo.findOne({ where: { id: purchaseId }, relations: ["user"] });
      if (!purchase) {
        logger.warn(`[VERIFY_TON_PAYMENT] Purchase ID ${purchaseId} not found.`);
        return res.status(404).json({ message: 'Purchase not found.' });
      }

      if (purchase.status === PurchaseStatus.PAID) {
        logger.info(`[VERIFY_TON_PAYMENT] Purchase ID ${purchaseId} is already marked as PAID.`);
        return res.json({ status: 'paid' });
      }

      if (purchase.currency === CurrencyType.TON && purchase.status === PurchaseStatus.PENDING) {
        const isPaid = await paymentService.verifyTonPayment(purchaseId);
        logger.info(`[VERIFY_TON_PAYMENT] Blockchain verification for purchase ID ${purchaseId}: ${isPaid ? 'PAID' : 'PENDING'}`);

        if (isPaid) {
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

          console.log(`TON payment verified and purchase ${purchaseId} updated.`);
          return res.json({ status: 'paid' });
        }
      }
      return res.json({ status: 'pending' });
    } catch (error) {
      console.error('Error verifying TON payment:', error);
      return res.status(500).json({ error: 'Failed to verify payment status.' });
    }
  }


  static async refundTicket(req: Request, res: Response) {
    const telegramId = req.params.id;
    const count = parseInt(req.query.count as string) || 1;

    try {
      const userRepo = AppDataSource.getRepository(User);
      const tourRepo = AppDataSource.getRepository(Tournament);
      const currentTournament = await tourRepo.findOne({
        where: { status: tournamentStatus.ACTIVE },
      });
      if (!currentTournament) {
        return res.status(400).json({ error: "No active tournament found" });
      }

      const user = await userRepo.findOne({
        where: { telegramId },
        relations: ["tickets"],
      });
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.yellowTickets < count) {
        return res.status(400).json({ error: "No tickets to sell" });
      }

      if (!user.walletAddress) {
        return res.status(400).json({ error: "User wallet not set" });
      }

      const refundAmount = currentTournament.ton * count;
      logger.info(`[SELL_TICKET] Refunding ${refundAmount} TON to user ${telegramId} for ${count} tickets`);
      const refundOk = await paymentService.refundTonPayment(
        user.walletAddress,
        refundAmount,
        `refund-${telegramId}-${Date.now()}`, // unique purchaseId/comment
      );

      if (!refundOk) {
        logger.error(`[TicketController] Refund failed for user ${telegramId}`);
        return res.status(500).json({ error: "Refund failed" });
      }

      user.yellowTickets -= count;
      user.totalTicketsBought -= count;
      await userRepo.save(user);

      currentTournament.ticketsSold -= count;
      await tourRepo.save(currentTournament);

      logger.info(`[SELL_TICKET] Successfully refunded ${refundAmount} TON to user ${telegramId}`);

      return res.json({ message: "Ticket sold successfully" });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }
}
