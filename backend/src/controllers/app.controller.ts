import { Request, Response } from "express";
import { User } from "../entities/user.entity";
import { AppDataSource } from "../data-source";
import { verifyTelegramAuth } from "../utils/verifyTelegram";
import logger from "../utils/logger";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import * as querystring from "querystring"
import { generateRefCode } from "../utils/generateRefCode";

const botToken = process.env.BOT_TOKEN;

type LeaderboardUser = {
  telegramId: string;
  firstName: string;
  lastName: string;
  username: string;
  [key: string]: any; // allow orderField
  isUser?: boolean;
};

export class AppController {
  static async launchApp(req: Request, res: Response) {
    const { telegramId, firstName, lastName, username } = req.body;
    const { initData } = req.body
    const data = querystring.parse(initData);

    logger.info(
      `[LAUNCH_APP] Request received from user: ${username} (ID: ${telegramId})`
    );

    if (!verifyTelegramAuth(data as Record<string, string>, botToken as string)) {
      logger.warn(
        `[LAUNCH_APP] Invalid Telegram data for user: ${username} (ID: ${telegramId})`
      );
      return res.status(403).json({ message: "Invalid Telegram data" });
    }
    try {
      const userRepo = AppDataSource.getRepository(User);
      let user = await userRepo.findOne({ where: { telegramId } });
      if (!user) {
        user = userRepo.create({
          telegramId,
          firstName,
          lastName,
          username,
          refralCode: generateRefCode(),
          totalTicketsBought: 0,
        });
        await userRepo.save(user);
        logger.info(
          `[LAUNCH_APP] New user created: ${username} (ID: ${telegramId})`
        );
      }
      const tourRepo = AppDataSource.getRepository(Tournament);
      const currentTournament = await tourRepo.findOne({
        where: { status: tournamentStatus.ACTIVE },
      });
      if (!currentTournament) {
        logger.error(
          `[LAUNCH_APP] No active tournament found when user: ${username} (ID: ${telegramId}) launched the app`
        );
        return res.status(400).json({ message: "No active tournament found" });
      }
      logger.info(
        `[LAUNCH_APP] User ${username} (ID: ${telegramId}) successfully launched the app.`
      );
      return res.status(200).json({
        user,
        totalTickets: currentTournament.totalTickets,
        ticketsSold: currentTournament.ticketsSold,
      });
    } catch (error) {
      logger.error(
        `[LAUNCH_APP] Error launching app for user: ${username} (ID: ${telegramId}) - ${error}`
      );
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  static async getLeaderboard(req: Request, res: Response) {
    const telegramId = req.params.telegramId;
    if (!telegramId) {
      return res.status(400).json({ message: "Telegram ID is required" });
    }
    const type = req.query.type as string; // "wales" | "referrals" | "live"
    const limit = parseInt((req.query.limit as string) || "10");
    logger.info(
      `[GET_LEADERBOARD] Request received for type: ${type} with limit: ${limit}`
    );

    try {
      const userRepo = AppDataSource.getRepository(User);
      let orderField: keyof User;
      switch (type) {
        case "wales":
          orderField = "totalTicketsBought";
          break;
        case "referrals":
          orderField = "referralsCount";
          break;
        case "live":
          orderField = "yellowTickets";
          break;
        default:
          return res.status(400).json({ message: "Invalid leaderboard type" });
      }

      const leaderboardRaw = await userRepo.find({
        order: { [orderField]: "DESC" },
        take: limit,
        select: ["telegramId", "firstName", "lastName", "username", orderField],
      });

      // Map to DTO
      let leaderboard: LeaderboardUser[] = leaderboardRaw.map((u) => ({
        ...u,
        isUser: false,
      }));

      // Check if the requested user is in the leaderboard
      const userIndex = leaderboard.findIndex(
        (u) => u.telegramId === telegramId
      );

      if (userIndex !== -1) {
        leaderboard[userIndex].isUser = true;
      } else {
        // Fetch user separately
        const user = await userRepo.findOne({
          where: { telegramId },
          select: [
            "telegramId",
            "firstName",
            "lastName",
            "username",
            orderField,
          ],
        });

        if (user) {
          leaderboard.push({
            ...user,
            isUser: true,
          });
        }
      }

      return res.json({ type, leaderboard });
    } catch (error) {
      logger.error(
        `[GET_LEADERBOARD] Error retrieving leaderboard for type: ${type} - ${error}`
      );
      return res.status(500).json({ message: "Internal server error" });
    }
  }
}
