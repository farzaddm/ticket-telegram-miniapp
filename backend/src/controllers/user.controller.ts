import { Request, Response } from "express";
import { AppDataSource } from "../data-source";
import { User } from "../entities/user.entity";
import { Ticket, CurrencyType, TicketStatus } from "../entities/ticket.entity";
import { PaymentService } from "../services/payment.service";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";

const paymentService = new PaymentService();

export class UserController {
  static async buyTicket(req: Request, res: Response) {
    const telegramId = req.params.id;
    const currency = req.query.currency as CurrencyType;

    if (!telegramId || !currency) {
      return res.status(400).json({ message: "Missing parameters" });
    }

    if (currency !== CurrencyType.STARS && currency !== CurrencyType.TON) {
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

      // 2. Create pending Ticket record within a transaction
      const ticket = ticketRepo.create({
        user,
        tournament: currentTournament,
        currency,
      });
      await ticketRepo.save(ticket);

      const paymentLink = await paymentService.createPaymentLink(
        ticket.id.toString(),
        currency
      );

      await queryRunner.commitTransaction();
      return res.json({ orderId: ticket.id, paymentLink });
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      console.error("Error in buyTicket:", error.message);
      return res
        .status(500)
        .json({ error: "Failed to create payment. Please try again." });
    } finally {
      await queryRunner.release();
    }
  }

  static async sellTicket(req: Request, res: Response) {
    const telegramId = req.params.id;
    try {
      const userRepo = AppDataSource.getRepository(User);
      const ticketRepo = AppDataSource.getRepository(Ticket);

      const user = await userRepo.findOne({
        where: { telegramId },
        relations: ["tickets"],
      });
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      if (user.yellowTickets <= 0) {
        return res.status(400).json({ error: "No tickets to sell" });
      }

      const ticket = await ticketRepo.findOne({
        where: {
          user: { telegramId: user.telegramId },
          status: TicketStatus.PAID,
        },
        relations: ["user"],
      });
      if (!ticket) {
        return res.status(400).json({ error: "No tickets to sell" });
      }
      ticket.status = TicketStatus.REFUNDED;
      await ticketRepo.save(ticket);

      user.yellowTickets -= 1;
      await userRepo.save(user);

      return res.json({ message: "Ticket sold successfully" });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }
}
