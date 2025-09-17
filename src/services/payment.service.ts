import { AppDataSource } from "../data-source";
import { CurrencyType, Purchase } from "../entities/purchase.entity";
import { Tournament, tournamentStatus } from "../entities/tournament.entity";
import logger from "../utils/logger";

const BOT_TOKEN = process.env.BOT_TOKEN!;
const TON_WALLET = process.env.TON_WALLET!; // treasury wallet address (public)
  process.env.TON_TESTNET_ENDPOINT || "https://testnet.toncenter.com/api/v2/jsonRPC";


export class PaymentService {
  private async createStarsInvoice(orderId: string, count: number) {
    const tourRepo = AppDataSource.getRepository(Tournament);
    const currentTournament = await tourRepo.findOne({
      where: { status: tournamentStatus.ACTIVE },
    });
    if(!currentTournament) {
      logger.error("[PAYMENT_SERVICE] No active tournament found when creating Stars invoice");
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
    if(!currentTournament) {
      logger.error("[PAYMENT_SERVICE] No active tournament found when creating TON link");
      throw new Error("No active tournament found");
    }

    const amount = currentTournament.ton * count;
    const nanoTon = Math.floor(amount * 1e9);
    return `https://tonhub.com/transfer/${TON_WALLET}?amount=${nanoTon}&text=${orderId}`;
  }

  async createPaymentLink(orderId: string, currency: CurrencyType, count: number) {
    logger.info(`[PAYMENT_SERVICE] Creating payment link for order ID: ${orderId} with currency: ${currency}`);
    if (currency === CurrencyType.STARS) {
      return this.createStarsInvoice(orderId, count);
    }
    if (currency === CurrencyType.TON) {
      return this.createTonLink(orderId, count);
    }
    throw new Error("Unsupported currency");
  }

  public async verifyTonPayment(purchaseId: string): Promise<boolean> {
    console.log(`wallet: ${TON_WALLET}, purchaseId: ${purchaseId}`);
    
    const url = `https://tonapi.io/v2/blockchain/accounts/${TON_WALLET}/transactions`;
    const TON_API_KEY = process.env.TON_API_KEY;
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${TON_API_KEY}`,
        },
      });

      console.log(`Response status: ${response.status}`); // Log the response status

      if (!response.ok) {
        const errorData = await response.json();
        logger.error(`[PAYMENT_SERVICE] Failed to fetch transactions: ${errorData.message}`);
        throw new Error(
          `HTTP error! status: ${response.status}, message: ${errorData.message}`
        );
      }
      const data = await response.json();
      console.log(`Data: ${JSON.stringify(data, null, 2)}`); // Log the full response data

      const purchaseRepo = AppDataSource.getRepository(Purchase);
      const purchase = await purchaseRepo.findOne({where: {id: purchaseId}})

      const transaction = data.transactions.find((tx: any) => {
        // Find the transaction that has the ticketId in its comment
        const comment = tx.in_msg?.message;

        // We also check the value to ensure the correct amount was sent
        const value = tx.in_msg?.value;
        const requiredAmountNanoTon = purchase!.ticketCount * 1e9; // 1 TON in nanoTONs

        return comment === purchaseId && value >= requiredAmountNanoTon;
      });
      logger.info(`[PAYMENT_SERVICE] TON payment verification for ticket ID ${purchaseId}: ${!!transaction}`);
      return !!transaction;
    } catch (error: any) {
      logger.error(`[PAYMENT_SERVICE] Failed to verify TON payment: ${error.message}`);
      return false;
    }
  }

}
