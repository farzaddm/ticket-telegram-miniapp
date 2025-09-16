import { AppDataSource } from "../data-source";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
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
      return;
    }

  } catch (error) {
    logger.error(`Error checking tournament status: ${error}`);
  }
}