import { WebhookController } from "../controllers/webhook.controller";
import { AppDataSource } from "../data-source";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import { User } from "../entities/user.entity";
import logger from "./logger";


export const checkForTournament = async () => {
  try {
    const tournamentRepository = AppDataSource.getRepository(Tournament);
    const activeTournament = await tournamentRepository.findOne({ where: { status: tournamentStatus.ACTIVE } });
    if (!activeTournament) {
      logger.info("No active tournament found. Creating a new tournament...");
      return;
    }
    if (activeTournament.ticketsSold == activeTournament.totalTickets) {
      logger.info("Tournament has sold all tickets. Marking as finished...");
      const userRepo = AppDataSource.getRepository(User);
      const usersWithYellowTickets = await userRepo.createQueryBuilder("user")
        .where("user.yellowTickets > 0")
        .orderBy("user.yellowTickets", "DESC")
        .getMany();

      await WebhookController.sendMessage(process.env.ADMIN_ID!,
        `🏆 Tournament Finished! 🏆\n\nThe tournament has sold all its tickets. Here are the users with yellow tickets:\n\n` +
        usersWithYellowTickets.map((user, index) =>
          `${index + 1}. ${user.telegramId} (@${user.username || "N/A"}) - Yellow Tickets: ${user.yellowTickets}`
        ).join("\n")
      );

      activeTournament.status = tournamentStatus.FINISHED;
      await tournamentRepository.save(activeTournament);
      logger.info("Tournament marked as finished and admin notified.");

      // make all users' yellowTickets to 0
      await userRepo.createQueryBuilder()
        .update(User)
        .set({ yellowTickets: 0 })
        .execute();

      logger.info("All users' yellow tickets have been reset to 0.");

      // create new tournament
      const newTournament = tournamentRepository.create({
        ton: activeTournament.ton,
        star: activeTournament.star,
        totalTickets: activeTournament.totalTickets,
        ticketsSold: 0,
        status: tournamentStatus.ACTIVE,
        startDate: new Date(),
      });
      await tournamentRepository.save(newTournament);
      logger.info("New tournament created and set to active.");

      // send message to admin with star and ton and totalticket
      await WebhookController.sendMessage(process.env.ADMIN_ID!,
        `New Tournament Created! 🎉\n\nA new tournament has been created with the following details:\n\n` +
        `- Total Tickets: ${newTournament.totalTickets}\n- TON Prize: ${newTournament.ton}\n- STAR Prize: ${newTournament.star}\n\n` +
        `The tournament is now active and ready for users to buy tickets!`
      );

      return;
    }

  } catch (error) {
    logger.error(`Error checking tournament status: ${error}`);
  }
}