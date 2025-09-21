import { AppDataSource } from "../data-source";
import { Purchase, PurchaseStatus } from "../entities/purchase.entity";
import { User } from "../entities/user.entity";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import { generateRefCode } from "../utils/generateRefCode";
import { broadcastTournamentState } from "..";
import logger from "../utils/logger";

export class WebhookService {
  public static async findUserByTelegramId(telegramId: string) {
    try {
      const userRepo = AppDataSource.getRepository(User);
      return userRepo.findOne({ where: { telegramId } });
    } catch (error) {
      logger.error(
        `[WEBHOOK_SERVICE] Error finding user by telegram ID: ${error}`
      );
    }
  }

  public static async findUserByRefCode(refralCode: string) {
    try {
      const userRepo = AppDataSource.getRepository(User);
      return userRepo.findOne({ where: { refralCode } });
    } catch (error) {
      logger.error(
        `[WEBHOOK_SERVICE] Error finding user by ref code: ${error}`
      );
    }
  }

  public static async createAndSaveUser(userData: any) {
    try {
      const userRepo = AppDataSource.getRepository(User);
      const newUser = userRepo.create({
        telegramId: userData.telegramId,
        username: userData.username,
        firstName: userData.firstName,
        lastName: userData.lastName,
        refralCode: generateRefCode(),
      });
      return userRepo.save(newUser);
    } catch (error) {
      logger.error(`[WEBHOOK_SERVICE] Error creating user: ${error}`);
    }
  }

  public static async incrementReferrals(user: User) {
    try {
      const userRepo = AppDataSource.getRepository(User);
      user.referralsCount += 1;
      return userRepo.save(user);
    } catch (error) {
      logger.error(`[WEBHOOK_SERVICE] Error incrementing referrals: ${error}`);
    }
  }

  public static async getAllUsers() {
    try {
      const userRepo = AppDataSource.getRepository(User);
      return userRepo
        .createQueryBuilder("user")
        .orderBy("user.yellowTickets", "DESC")
        .take(50)
        .getMany();
    } catch (error) {
      logger.error(`[WEBHOOK_SERVICE] Error getting all users: ${error}`);
    }
  }

  public static async findActiveTournament() {
    try {
      const tourRepo = AppDataSource.getRepository(Tournament);
      return tourRepo.findOne({ where: { status: tournamentStatus.ACTIVE } });
    } catch (error) {
      logger.error(
        `[WEBHOOK_SERVICE] Error finding active tournament: ${error}`
      );
    }
  }

  public static async editActiveTournament(tournamentData: any) {
    const tourRepo = AppDataSource.getRepository(Tournament);
    try {
      const activeTournament = await tourRepo.findOne({
        where: { status: tournamentStatus.ACTIVE },
      });
      if (!activeTournament)
        return { data: "No active tournament found", status: false };
      if (tournamentData.tickets < activeTournament.ticketsSold)
        return {
          data: `The total tickets should be more than already soled tickets. soledTickets: ${activeTournament.ticketsSold}`,
          status: false,
        };
      if (tournamentData.ton <= 0 || tournamentData.star <= 0)
        return {
          data: "TON and Star prices must be greater than zero",
          status: false,
        };
      activeTournament.ton = tournamentData.ton;
      activeTournament.star = tournamentData.star;
      activeTournament.totalTickets = tournamentData.tickets;
      return { data: tourRepo.save(activeTournament), status: true };
    } catch (error) {
      logger.error(`[WEBHOOK_SERVICE] Error editing tournament: ${error}`);
    }
  }

  public static async processSuccessfulPayment(
    purchaseId: string,
    telegramId: string
  ) {
    const queryRunner = AppDataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const purchaseRepo = queryRunner.manager.getRepository(Purchase);
      const userRepo = queryRunner.manager.getRepository(User);
      const tourRepo = queryRunner.manager.getRepository(Tournament);

      const purchase = await purchaseRepo
        .createQueryBuilder("purchase")
        .where("purchase.id = :id", { id: purchaseId })
        .setLock("pessimistic_write")
        .getOne();

      if (purchase && purchase.status === PurchaseStatus.PENDING) {
        purchase.status = PurchaseStatus.PAID;
        await purchaseRepo.save(purchase);

        const user = await userRepo.findOne({ where: { telegramId } });
        const currentTournament = await tourRepo.findOne({
          where: { status: tournamentStatus.ACTIVE },
        });

        if (user && currentTournament) {
          user.yellowTickets += purchase.ticketCount;
          user.totalTicketsBought += purchase.ticketCount;
          currentTournament.ticketsSold += purchase.ticketCount;
          await tourRepo.save(currentTournament);
          await userRepo.save(user);
          logger.info(
            `[WEBHOOK_SERVICE] Updated user ${telegramId} and tournament after purchase ${purchaseId}`
          );
        }
        await queryRunner.commitTransaction();
        await broadcastTournamentState();
        logger.info(
          `[WEBHOOK_SERVICE] Processed successful star payment for purchase ${purchaseId}`
        );
      } else {
        await queryRunner.rollbackTransaction();
        logger.warn(
          `[WEBHOOK_SERVICE] Purchase ${purchaseId} not found or already processed`
        );
        throw new Error("Purchase not found or already processed.");
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      logger.error(
        `[WEBHOOK_SERVICE] Error processing payment for purchase ${purchaseId}: ${error}`
      );
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  public static async closeActiveTournament() {
    try {
      const tourRepo = AppDataSource.getRepository(Tournament);
      const activeTournament = await tourRepo.findOne({
        where: { status: tournamentStatus.ACTIVE },
      });
      if (!activeTournament) return "No active tournament found";
      if (activeTournament.isClosed) return "Tournament is already closed";

      activeTournament.isClosed = true;
      await tourRepo.save(activeTournament);
      return "Tournament closed successfully";
    } catch (error) {}
  }

  public static async isTournamentClosed() {
    try {
      const tourRepo = AppDataSource.getRepository(Tournament);
      const activeTournament = await tourRepo.findOne({
        where: { status: tournamentStatus.ACTIVE },
      });
      if (!activeTournament) return true;
      return activeTournament.isClosed;
    } catch (error) {}
  }
}
