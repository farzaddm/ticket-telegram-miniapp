import { AppDataSource } from "../data-source";
import { Purchase, PurchaseStatus } from "../entities/purchase.entity";
import { User } from "../entities/user.entity";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import { generateRefCode } from "../utils/generateRefCode";
import { broadcastTournamentState } from "..";

export class WebhookService {
  public static async findUserByTelegramId(telegramId: string) {
    const userRepo = AppDataSource.getRepository(User);
    return userRepo.findOne({ where: { telegramId } });
  }

  public static async findUserByRefCode(refralCode: string) {
    const userRepo = AppDataSource.getRepository(User);
    return userRepo.findOne({ where: { refralCode } });
  }

  public static async createAndSaveUser(userData: any) {
    const userRepo = AppDataSource.getRepository(User);
    const newUser = userRepo.create({
      telegramId: userData.telegramId,
      username: userData.username,
      firstName: userData.firstName,
      lastName: userData.lastName,
      refralCode: generateRefCode(),
    });
    return userRepo.save(newUser);
  }

  public static async incrementReferrals(user: User) {
    const userRepo = AppDataSource.getRepository(User);
    user.referralsCount += 1;
    return userRepo.save(user);
  }

  public static async getAllUsers() {
    const userRepo = AppDataSource.getRepository(User);
    return userRepo.createQueryBuilder("user")
      .orderBy("user.yellowTickets", "DESC")
      .take(50)
      .getMany();
  }

  public static async findActiveTournament() {
    const tourRepo = AppDataSource.getRepository(Tournament);
    return tourRepo.findOne({ where: { status: tournamentStatus.ACTIVE } });
  }

  public static async editActiveTournament(tournamentData: any) {
    const tourRepo = AppDataSource.getRepository(Tournament);
    const activeTournament = await tourRepo.findOne({ where: { status: tournamentStatus.ACTIVE } });
    if (!activeTournament) throw new Error("No active tournament found");
    activeTournament.ton = tournamentData.ton;
    activeTournament.star = tournamentData.star;
    activeTournament.totalTickets += tournamentData.tickets;
    return tourRepo.save(activeTournament);
  }

  public static async processSuccessfulPayment(purchaseId: string, telegramId: string) {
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
        const currentTournament = await tourRepo.findOne({ where: { status: tournamentStatus.ACTIVE } });

        if (user && currentTournament) {
          user.yellowTickets += purchase.ticketCount;
          user.totalTicketsBought += purchase.ticketCount;
          currentTournament.ticketsSold += purchase.ticketCount;
          await tourRepo.save(currentTournament);
          await userRepo.save(user);
        }
        await queryRunner.commitTransaction();
        await broadcastTournamentState();
      } else {
        await queryRunner.rollbackTransaction();
        throw new Error("Purchase not found or already processed.");
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  public static async closeActiveTournament() {
    try{
      const tourRepo = AppDataSource.getRepository(Tournament);
      const activeTournament = await tourRepo.findOne({ where: { status: tournamentStatus.ACTIVE } });
      if (!activeTournament) return "No active tournament found";
      if (activeTournament.isClosed) return "Tournament is already closed";
      
      activeTournament.status = tournamentStatus.FINISHED;
      activeTournament.isClosed = true;
      await tourRepo.save(activeTournament);
      return "Tournament closed successfully";
    } catch (error) { 
    }
  }

  public static async isTournamentClosed() {
    try {
      const tourRepo = AppDataSource.getRepository(Tournament);
      const activeTournament = await tourRepo.findOne({ where: { status: tournamentStatus.ACTIVE } });
      if (!activeTournament) return true;
      return activeTournament.isClosed;

    } catch (error) {

    }
  }
}