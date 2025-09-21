import { AppDataSource } from "../data-source";
import {
  CurrencyType,
} from "../entities/purchase.entity";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import logger from "../utils/logger";
import { Address } from "ton";
import { beginCell } from "@ton/ton";

const BOT_TOKEN = process.env.BOT_TOKEN!;
const TON_WALLET = process.env.TON_WALLET!; // treasury wallet address (public)

export class PaymentService {
  private async createStarsInvoice(orderId: string, count: number) {
    const tourRepo = AppDataSource.getRepository(Tournament);
    const currentTournament = await tourRepo.findOne({
      where: { status: tournamentStatus.ACTIVE },
    });
    if (!currentTournament) {
      logger.error(
        "[PAYMENT_SERVICE] No active tournament found when creating Stars invoice"
      );
      throw new Error("No active tournament found");
    }
    const amount = currentTournament.star * count;

    const url = `https://api.telegram.org/bot${BOT_TOKEN}/createInvoiceLink`;
    const body = {
      title: "Tournament Ticket",
      description: "Buy ticket with Telegram Stars",
      payload: orderId,
      provider_token: "",
      currency: "XTR",
      prices: [{ label: "Ticket", amount }],
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (!data.ok) throw new Error(data.description);
    return data.result as string; // invoice link
  }

  private async createTonLink(orderId: string, count: number) {
    const tourRepo = AppDataSource.getRepository(Tournament);
    const currentTournament = await tourRepo.findOne({
      where: { status: tournamentStatus.ACTIVE },
    });
    if (!currentTournament) {
      logger.error(
        "[PAYMENT_SERVICE] No active tournament found when creating TON link"
      );
      throw new Error("No active tournament found");
    }

    const amount = currentTournament.ton * count;
    const nanoTon = Math.floor(amount * 1e9);
    const normalizedAddress = Address.parse(TON_WALLET).toString({
      bounceable: true,
    });

    // create TON payload as a Cell with text comment (UUID)
    const body = beginCell()
      .storeUint(0, 32)
      .storeStringTail(orderId)
      .endCell();

    return {
      validUntil: Math.floor(Date.now() / 1000) + 300, // 5 minutes validity
      messages: [
        {
          address: normalizedAddress,
          amount: nanoTon.toString(),
          payload: body.toBoc().toString("base64"), // used as comment/memo
        },
      ],
    };
  }

  async createPaymentLink(
    orderId: string,
    currency: CurrencyType,
    count: number
  ) {
    logger.info(
      `[PAYMENT_SERVICE] Creating payment link for order ID: ${orderId} with currency: ${currency}`
    );
    if (currency === CurrencyType.STARS) {
      return this.createStarsInvoice(orderId, count);
    }
    if (currency === CurrencyType.TON) {
      return this.createTonLink(orderId, count);
    }
    throw new Error("Unsupported currency");
  }
}
