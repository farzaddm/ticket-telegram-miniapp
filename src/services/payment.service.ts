import { AppDataSource } from "../data-source";
import { CurrencyType, Purchase } from "../entities/purchase.entity";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import logger from "../utils/logger";
import { Address } from "ton";
import { beginCell, Cell } from "@ton/ton";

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

  public async verifyTonPayment(purchaseId: string) {
    console.log(
      `[VERIFY TON] wallet: ${TON_WALLET}, purchaseId: ${purchaseId}`
    );

    const url = `https://tonapi.io/v2/blockchain/accounts/${TON_WALLET}/transactions`;
    const TON_API_KEY = process.env.TON_API_KEY;

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${TON_API_KEY}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        logger.error(
          `[PAYMENT_SERVICE] Failed to fetch TON transactions: ${errorData.message}`
        );
        throw new Error(
          `HTTP error! status: ${response.status}, message: ${errorData.message}`
        );
      }

      const data = await response.json();
      logger.info(`response data: ${JSON.stringify(data)}`);

      // Load the purchase record (ticket count etc.)
      const purchaseRepo = AppDataSource.getRepository(Purchase);
      const purchase = await purchaseRepo.findOne({
        where: { id: purchaseId },
      });
      if (!purchase) {
        logger.error(`[PAYMENT_SERVICE] Purchase not found: ${purchaseId}`);
        return false;
      }

      const requiredAmountNanoTon = purchase.ticketCount * 1e9; // 1 TON = 1e9 nanoTONs

      // check each transaction
      for (const tx of data.transactions) {
        try {
          const value = Number(tx.in_msg?.value ?? 0);
          if (value < requiredAmountNanoTon) continue;

          const destAddr = Address.parse(tx.in_msg?.destination?.address);
          const walletAddr = Address.parse(TON_WALLET);
          if (!destAddr.equals(walletAddr)) continue;

          logger.info(`value: ${value}`);
          logger.info(`dest: ${destAddr}`);

          // decode comment payload if exists
          let comment: string | undefined;

          if (tx.in_msg?.decoded_op_name === "text_comment") {
            comment = tx.in_msg?.decoded_body?.text;
          } else if (tx.in_msg?.raw_body) {
            try {
              const cell = Cell.fromBoc(Buffer.from(tx.in_msg.raw_body, "base64"))[0];
              const slice = cell.beginParse();
              const op = slice.loadUint(32);
              if (op === 0) comment = slice.loadStringTail();
            } catch (err) {
              console.error("Failed to decode raw_body", err);
            }
          }

          if (comment === purchaseId) {
            console.log("[PAYMENT_SERVICE] Found transaction for purchase",purchaseId,tx.hash);
            return true;
          }
        } catch (err) {
          console.error(`[PAYMENT_SERVICE] Error decoding transaction:`, err);
          continue;
        }
      }

      logger.info(
        `[PAYMENT_SERVICE] TON payment verification failed for purchase ${purchaseId}`
      );
      return false;
    } catch (error: any) {
      logger.error(
        `[PAYMENT_SERVICE] Failed to verify TON payment: ${error.message}`
      );
      return false;
    }
  }
}
