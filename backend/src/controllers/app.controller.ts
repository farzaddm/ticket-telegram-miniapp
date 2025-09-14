import { Request, Response } from "express";
import { User } from "../entities/user.entity";
import { AppDataSource } from "../data-source";
// import { verifyTelegramAuth } from "../utils/verifyTelegram";

// const botToken = process.env.BOT_TOKEN;
export class AppController {

  static async launchApp(req: Request, res: Response) {
    // if (!verifyTelegramAuth(req.body, botToken as string)) {
    //   return res.status(403).json({ message: "Invalid Telegram data" });
    // }
    try {
      const { telegramId, firstName, lastName, username } = req.body;
      const userRepo = AppDataSource.getRepository(User);
      let user = await userRepo.findOne({ where: { telegramId } });
      if (!user) {
        user = userRepo.create({
          telegramId,
          firstName,
          lastName,
          username,
          refralCode: Math.random().toString(36).substring(2, 15),
          totalTicketsBought: 0,
        });
        await userRepo.save(user);
      }
      return res.status(200).json(user);
    } catch (error) {
      console.error("Error launching app:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  static async getLeaderboard(req: Request, res: Response) {
    const type = req.query.type as string; // "wales" | "referrals" | "live"
    const limit = parseInt((req.query.limit as string) || "10");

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

      const leaderboard = await userRepo.find({
        order: { [orderField]: "DESC" },
        take: limit,
        select: ["telegramId", "firstName", "lastName", "username", orderField],
      });

      return res.json({ type, leaderboard });
    } catch (error) {
      console.error("Error getting leaderboard:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
}
