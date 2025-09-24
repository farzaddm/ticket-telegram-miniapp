import { Request, Response } from "express";
import logger from "../utils/logger";
import { WebhookService } from "../services/webhook.service";
import axios from "axios";

const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;
const BOT_TOKEN = process.env.BOT_TOKEN!;
const ADMIN_ID = process.env.ADMIN_ID!;
const FRONT_URL = process.env.FRONTEND_URL!;
const BACK_URL = process.env.BACKEND_URL!;
const WELCOME_PIC = `${BACK_URL}/pictures/gift.jpg`;
const ADMIN_PASSWORD = "tg444";

// In-memory admin sessions to track conversation steps
interface AdminSession {
  step?: string;
  tickets?: number;
  ton?: number;
  target_user_id?: number;
}
const adminSessions: Record<string, AdminSession> = {};

// Menu keyboard
const adminMenuKeyboard = {
  inline_keyboard: [
    [{ text: "Edit Tournament", callback_data: "edit_tournament" }],
    [{ text: "Close Bot", callback_data: "close_bot" }],
    [{ text: "Users Info", callback_data: "users_info" }],
    [{ text: "Send Message", callback_data: "send_message" }],
    [{ text: "Message All Users", callback_data: "send_message_all" }],
    [{ text: "🚪 Cancel / Exit", callback_data: "cancel" }],
  ],
};

export class WebhookController {
  static async handleTelegramWebhook(req: Request, res: Response) {
    // 1. Security Check
    const secretToken = req.headers["x-telegram-bot-api-secret-token"];
    if (secretToken !== WEBHOOK_SECRET) {
      return res.status(403).send("Forbidden");
    }

    const update = req.body;

    // --- 2. Handle /start command (Mini App entry) ---
    if (update.message?.text?.startsWith("/start")) {
      logger.info(
        `[WEBHOOK] /start command received from ${update.message.from.username}`
      );
      const chatId = update.message.chat.id;
      const telegram_id = update.message.from.id.toString();
      const username = update.message.from.username;
      const first_name = update.message.from.first_name;
      const last_name = update.message.from.last_name;

      const isClosed = await WebhookService.isTournamentClosed();
      if (isClosed) {
        logger.info(
          `[WEBHOOK] Tournament is closed. Informing user ${username}.`
        );
        await WebhookController.sendMessage(
          chatId,
          "❌ Sorry, the tournament is currently closed. Please try again later."
        );
        return res.sendStatus(200);
      }

      try {
        let started_user = await WebhookService.findUserByTelegramId(
          telegram_id
        );
        if (!started_user) {
          started_user = await WebhookService.createAndSaveUser({
            telegramId: telegram_id,
            username,
            firstName: first_name,
            lastName: last_name,
          });
          // Handle referral code
          const args = update.message.text.split(" ").slice(1);
          if (args.length) {
            const refUser = await WebhookService.findUserByRefCode(args[0]);

            if (refUser) {
              await WebhookService.incrementReferrals(refUser);
              logger.info(
                `[REFERRAL] User ${refUser.username} referred new user ${username} and earned 1 black ticket.`
              );
            }
          }
        }
      } catch {
        logger.error("[WEBHOOK] Error handling referral code on /start");
      }

      const keyboard = {
        inline_keyboard: [
          [{ text: "🚀 Open App", web_app: { url: FRONT_URL } }],
          [
            {
              text: "📢 Subscribe channel",
              url: "https://t.me/TournamentGift",
            },
          ],
        ],
      };

      const welcomeMessage = `
🎟️ Hey, @${username}! Welcome to Tournamentgift 🚀

Tournamentgift is your gateway to exciting tournaments where every ticket brings you closer to amazing rewards. ✨

Here’s how it works:
- 🎫 Buy tickets using TON or Stars.
- 👥 Invite friends — Get one black ticket!
- 💎 Track your tickets and wins directly inside this bot.

👉 Tap the button below to start buying tickets and secure your spot in the tournament!
`;

      await WebhookController.sendPhoto(
        chatId,
        welcomeMessage,
        WELCOME_PIC,
        keyboard
      );
      logger.info(`[WEBHOOK] Sent welcome message to ${chatId}`);
    }

    // Handle /admin command
    if (
      update.message?.text === "/admin" &&
      update.message.from.id.toString() === ADMIN_ID
    ) {
      adminSessions[ADMIN_ID] = { step: "await_password" };
      await WebhookController.sendMessage(
        ADMIN_ID,
        "🔑 Please enter the admin password:"
      );
      logger.info("[ADMIN] Admin access requested, awaiting password.");
      return res.sendStatus(200);
    }

    // Handle messages from admin
    if (update.message && update.message.from.id.toString() === ADMIN_ID) {
      const session = adminSessions[ADMIN_ID];
      if (!session) return res.sendStatus(200);

      switch (session.step) {
        case "await_password":
          if (update.message.text === ADMIN_PASSWORD) {
            session.step = "menu";
            await WebhookController.sendMessage(ADMIN_ID, "✅ Access granted.");
            await WebhookController.sendMessage(
              ADMIN_ID,
              "📋 Admin Menu:",
              adminMenuKeyboard
            );
            logger.info("[ADMIN] Admin logged in successfully.");
          } else {
            delete adminSessions[ADMIN_ID];
            await WebhookController.sendMessage(
              ADMIN_ID,
              "❌ Wrong password. Access denied."
            );
            logger.warn("[ADMIN] Admin provided wrong password.");
          }
          break;

        // Tournament Steps
        case "edit_tournament_step1":
          session.tickets = parseInt(update.message.text) || 0;
          session.step = "edit_tournament_step2";
          await WebhookController.sendMessage(ADMIN_ID, "💰 Enter TON value:");
          break;

        case "edit_tournament_step2":
          session.ton = parseFloat(update.message.text);
          session.step = "edit_tournament_step3";
          await WebhookController.sendMessage(ADMIN_ID, "⭐ Enter Star value:");
          break;

        case "edit_tournament_step3":
          const star = parseFloat(update.message.text);
          const activeTournament = await WebhookService.findActiveTournament();
          if (!activeTournament) {
            await WebhookController.sendMessage(
              ADMIN_ID,
              "❌ No active tournament found."
            );
            session.step = "menu";
            await WebhookController.sendMessage(
              ADMIN_ID,
              "📋 Admin Menu:",
              adminMenuKeyboard
            );
            logger.info("[ADMIN] No active tournament found during edit.");
            break;
          }
          const res = await WebhookService.editActiveTournament({
            tickets: session.tickets!,
            ton: session.ton!,
            star: star,
          });
          if (res?.status) {
            await WebhookController.sendMessage(
              ADMIN_ID,
              `✅ Tournament updated:\n- add Tickets: ${session.tickets}\n- TON: ${session.ton}\n- STAR: ${star}`
            );
            logger.info("[ADMIN] Tournament edited successfully.");
          } else {
            await WebhookController.sendMessage(ADMIN_ID, res?.data as string);
            logger.info(`[ADMIN] ${res?.data}`);
          }
          session.step = "menu";
          await WebhookController.sendMessage(
            ADMIN_ID,
            "📋 Admin Menu:",
            adminMenuKeyboard
          );
          break;

        // Send Message Steps
        case "send_message_step1":
          session.target_user_id = parseInt(update.message.text);
          session.step = "send_message_step2";
          await WebhookController.sendMessage(
            ADMIN_ID,
            "✅ Got the User ID.\nNow enter the message you want to send:"
          );
          break;

        case "send_message_step2":
          try {
            await WebhookController.sendMessage(
              session.target_user_id!,
              update.message.text
            );
            await WebhookController.sendMessage(
              ADMIN_ID,
              "✅ Message sent successfully!"
            );
            await WebhookController.sendMessage(
              ADMIN_ID,
              "📋 Admin Menu:",
              adminMenuKeyboard
            );
            logger.info(
              `[ADMIN] Message sent to user ID ${session.target_user_id}`
            );
          } catch (e) {
            await WebhookController.sendMessage(
              ADMIN_ID,
              `❌ Failed to send message: ${e}`
            );
            logger.error(
              `[ADMIN] Failed to send message to user ID ${session.target_user_id}: ${e}`
            );
          }
          session.step = "menu";
          break;

        case "send_message_all_step1":
          try {
            const broadcastText = update.message?.text;
            const users = await WebhookService.getAllUsers();
            if (!users || users.length === 0) {
              await WebhookController.sendMessage(
                ADMIN_ID,
                "❌ No users found in the database."
              );
              logger.info("[ADMIN] No users found in database.");
              session.step = "menu";
              break;
            }

            let successCount = 0;

            // Option A (safe but slower): sequential
            for (const user of users) {
              try {
                const hasSent = await WebhookController.sendMessage(
                  user.telegramId,
                  broadcastText
                );
                if (hasSent) successCount++;
              } catch (e) {
                logger.error(
                  `[ADMIN] Failed to send message to user ID ${user.telegramId}: ${e}`
                );
              }
            }

            await WebhookController.sendMessage(
              ADMIN_ID,
              `✅ Message sent to ${successCount} users successfully!`
            );
            await WebhookController.sendMessage(
              ADMIN_ID,
              "📋 Admin Menu:",
              adminMenuKeyboard
            );
            logger.info(
              `[ADMIN] Broadcast message sent to ${successCount} users.`
            );
            session.step = "menu";
          } catch (e) {
            await WebhookController.sendMessage(
              ADMIN_ID,
              `❌ Failed to send broadcast: ${e}`
            );
            logger.error(`[ADMIN] Failed to send broadcast: ${e}`);
            session.step = "menu";
          }
          break;
      }
    }

    // Handle button presses (callback_query)
    if (
      update.callback_query &&
      update.callback_query.from.id.toString() === ADMIN_ID
    ) {
      const session = adminSessions[ADMIN_ID] || { step: "menu" };
      const callbackData = update.callback_query.data;

      switch (callbackData) {
        case "edit_tournament":
          session.step = "edit_tournament_step1";
          adminSessions[ADMIN_ID] = session;
          await WebhookController.sendMessage(
            ADMIN_ID,
            "🎟️ Enter the total number of tickets you want for the current tournament (e.g. 2500):"
          );
          break;

        case "users_info":
          const users = await WebhookService.getAllUsers();
          if (!users) {
            await WebhookController.sendMessage(
              ADMIN_ID,
              "❌ No users found in the database."
            );
            logger.info("[ADMIN] No users found in database.");
            break;
          }
          await WebhookController.sendMessage(
            ADMIN_ID,
            `👥 Total Users: ${users.length}\n\n` +
              users
                .map(
                  (user, index) =>
                    `${index + 1}. '${user.telegramId}' (@${
                      user.username || "N/A"
                    }) \n   - Yellow Tickets: ${user.yellowTickets}`
                )
                .join("\n")
          );
          await WebhookController.sendMessage(
            ADMIN_ID,
            "📋 Admin Menu:",
            adminMenuKeyboard
          );
          logger.info("[ADMIN] Displayed users info.");
          break;

        case "send_message":
          session.step = "send_message_step1";
          adminSessions[ADMIN_ID] = session;
          await WebhookController.sendMessage(
            ADMIN_ID,
            "✉️ Enter the target User ID:"
          );
          break;

        case "send_message_all":
          session.step = "send_message_all_step1";
          adminSessions[ADMIN_ID] = session;
          await WebhookController.sendMessage(
            ADMIN_ID,
            "✍️ Please send me the message you want to broadcast to all users."
          );
          break;

        case "close_bot":
          const message = await WebhookService.closeActiveTournament();
          await WebhookController.sendMessage(ADMIN_ID, message as string);
          break;

        case "cancel":
          delete adminSessions[ADMIN_ID];
          await WebhookController.sendMessage(
            ADMIN_ID,
            "❌ Admin session cancelled."
          );
          logger.info("[ADMIN] Admin session cancelled.");
          break;
      }

      // Answer callback query to remove "loading" state in Telegram
      await fetch(
        `https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ callback_query_id: update.callback_query.id }),
        }
      );
    }

    // --- 4. Handle payments (Stars) ---
    // STEP 1: Handle pre-checkout query
    if (update.pre_checkout_query) {
      const queryId = update.pre_checkout_query.id;

      try {
        // Always answer pre-checkout query within 10 seconds
        await axios.post(
          `https://api.telegram.org/bot${BOT_TOKEN}/answerPreCheckoutQuery`,
          {
            pre_checkout_query_id: queryId,
            ok: true,
          }
        );

        logger.info(`[STARS_WEBHOOK] Pre-checkout query ${queryId} approved.`);
      } catch (err) {
        logger.error(
          `[STARS_WEBHOOK] Failed to answer pre-checkout query: ${err}`
        );
      }

      return res.sendStatus(200);
    }

    // STEP 2: Handle successful payment
    if (update.message?.successful_payment) {
      const { invoice_payload } = update.message.successful_payment;
      const purchaseId = invoice_payload;
      const telegramId = update.message.from.id.toString();
      logger.info(
        `[STARS_WEBHOOK] Received payment for purchase ID: ${purchaseId}`
      );

      try {
        await WebhookService.processSuccessfulPayment(purchaseId, telegramId);
        logger.info(
          `[STARS_WEBHOOK] Purchase ${purchaseId} processed successfully.`
        );
      } catch (error) {
        logger.error(
          `[STARS_WEBHOOK] Error processing payment for purchase ID ${purchaseId}: ${error}`
        );
        await WebhookController.sendMessage(
          update.message.from.id,
          "❌ Sorry, there was an issue processing your payment."
        );
      }
    }

    res.sendStatus(200);
  }

  public static async sendMessage(
    chatId: number | string,
    text: string,
    keyboard?: any
  ) {
    const body: any = { chat_id: chatId.toString(), text };
    if (keyboard) body.reply_markup = keyboard;

    const res = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );

    const data = await res.json();
    console.log(data);

    if (!data.ok) {
      logger.error(`[SEND_MESSAGE] Telegram error: ${data.description}`);
      return false;
    }
    return true;
  }

  private static async sendPhoto(
    chatId: number | string,
    caption: string,
    photoPath: string,
    keyboard?: any
  ) {
    const body: any = {
      chat_id: chatId.toString(),
      caption,
      photo: photoPath,
    };
    if (keyboard) body.reply_markup = keyboard;

    const res = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    const data = await res.json();
    if (!data.ok) logger.error(`[SEND_PHOTO] Telegram error: ${data.description}`);
  }
}
