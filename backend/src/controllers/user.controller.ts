import { Request, Response } from "express";
import { AppDataSource } from "../data-source";
import { User } from "../entities/user.entity";
import { Ticket, CurrencyType, TicketStatus } from "../entities/ticket.entity";
import { PaymentService } from "../services/payment.service";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import logger from "../utils/logger";

const paymentService = new PaymentService();

export class UserController {
  static async buyTicket(req: Request, res: Response) {
    const telegramId = req.params.id;
    const currency = req.query.currency as CurrencyType;
    logger.info(`[BUY_TICKET] User ${telegramId} is attempting to buy a ticket with currency: ${currency}`);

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
      const ticketRepo = queryRunner.manager.getRepository(Ticket);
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

      const ticket = ticketRepo.create({
        user,
        tournament: currentTournament,
        currency,
      });
      await ticketRepo.save(ticket);
      logger.info(`[BUY_TICKET] Created pending ticket ${ticket.id} for user ${telegramId}`);

      const paymentLink = await paymentService.createPaymentLink(
        ticket.id.toString(),
        currency
      );

      await queryRunner.commitTransaction();
      logger.info(`[BUY_TICKET] Payment link created for ticket ${ticket.id}: ${paymentLink}`);
      return res.json({ orderId: ticket.id, paymentLink });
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
    const { ticketId } = req.params;
    logger.info(`[VERIFY_TON_PAYMENT] Verifying payment status for ticket ID: ${ticketId}`);

    if (!ticketId) {
      return res.status(400).json({ error: 'Ticket ID is required.' });
    }

    try {
      const ticketRepo = AppDataSource.getRepository(Ticket);
      const userRepo = AppDataSource.getRepository(User);

      const ticket = await ticketRepo.findOne({ where: { id: parseInt(ticketId) }, relations: ["user"] });
      if (!ticket) {
        logger.warn(`[VERIFY_TON_PAYMENT] Ticket ID ${ticketId} not found.`);
        return res.status(404).json({ message: 'Ticket not found.' });
      }

      if (ticket.status === TicketStatus.PAID) {
        logger.info(`[VERIFY_TON_PAYMENT] Ticket ID ${ticketId} is already marked as PAID.`);
        return res.json({ status: 'paid' });
      }

      if (ticket.currency === CurrencyType.TON && ticket.status === TicketStatus.PENDING) {
        const isPaid = await paymentService.verifyTonPayment(ticketId);
        logger.info(`[VERIFY_TON_PAYMENT] Blockchain verification for ticket ID ${ticketId}: ${isPaid ? 'PAID' : 'PENDING'}`);

        if (isPaid) {
          ticket.status = TicketStatus.PAID;
          await ticketRepo.save(ticket);

          const user = await userRepo.findOne({ where: { telegramId: ticket.user.telegramId } });
          if (user) {
            user.yellowTickets += 1;
            user.totalTicketsBought += 1;
            await userRepo.save(user);
          }

          console.log(`TON payment verified and ticket ${ticketId} updated.`);
          return res.json({ status: 'paid' });
        }
      }
      return res.json({ status: 'pending' });
    } catch (error) {
      console.error('Error verifying TON payment:', error);
      return res.status(500).json({ error: 'Failed to verify payment status.' });
    }
  }


  // static async sellTicket(req: Request, res: Response) {
  //   const telegramId = req.params.id;
  //   try {
  //     const userRepo = AppDataSource.getRepository(User);
  //     const ticketRepo = AppDataSource.getRepository(Ticket);

  //     const user = await userRepo.findOne({
  //       where: { telegramId },
  //       relations: ["tickets"],
  //     });
  //     if (!user) {
  //       return res.status(404).json({ error: "User not found" });
  //     }

  //     if (user.yellowTickets <= 0) {
  //       return res.status(400).json({ error: "No tickets to sell" });
  //     }

  //     const ticket = await ticketRepo.findOne({
  //       where: {
  //         user: { telegramId: user.telegramId },
  //         status: TicketStatus.PAID,
  //       },
  //       relations: ["user"],
  //     });
  //     if (!ticket) {
  //       return res.status(400).json({ error: "No tickets to sell" });
  //     }
  //     ticket.status = TicketStatus.REFUNDED;
  //     await ticketRepo.save(ticket);

  //     user.yellowTickets -= 1;
  //     await userRepo.save(user);

  //     return res.json({ message: "Ticket sold successfully" });
  //   } catch (error: any) {
  //     return res.status(500).json({ error: error.message });
  //   }
  // }
}
