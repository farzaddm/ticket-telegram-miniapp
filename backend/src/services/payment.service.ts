import { CurrencyType } from "../entities/ticket.entity";
import logger from "../utils/logger";

const BOT_TOKEN = process.env.BOT_TOKEN!;
const TON_WALLET = process.env.TON_WALLET!; // your TON wallet address

export class PaymentService {
  private async createStarsInvoice(orderId: string) {
    const url = `https://api.telegram.org/bot${BOT_TOKEN}/createInvoiceLink`;

    const body = {
      title: "Tournament Ticket",
      description: "Buy ticket with Telegram Stars",
      payload: orderId,
      provider_token: "",
      currency: "XTR",
      prices: [{ label: "Ticket", amount: 1 }],
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (!data.ok) throw new Error(data.description);

    logger.info(`[PAYMENT_SERVICE] Invoice link: ${data.result}`);
    return data.result as string; // invoice link
  }

  private async createTonLink(orderId: string) {
    const amountTon = 1;
    const nanoTon = Math.floor(amountTon * 1e9);
    return `ton://transfer/${TON_WALLET}?amount=${nanoTon}&text=${orderId}`;
  }

  async createPaymentLink(orderId: string, currency: CurrencyType) {
    logger.info(`[PAYMENT_SERVICE] Creating payment link for order ID: ${orderId} with currency: ${currency}`);
    if (currency === CurrencyType.STARS) {
      return this.createStarsInvoice(orderId);
    }
    if (currency === CurrencyType.TON) {
      return this.createTonLink(orderId);
    }
    throw new Error("Unsupported currency");
  }

  public async verifyTonPayment(ticketId: string): Promise<boolean> {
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
        logger.error(`[PAYMENT_SERVICE] Failed to fetch transactions: ${errorData.message}`);
        throw new Error(
          `HTTP error! status: ${response.status}, message: ${errorData.message}`
        );
      }
      const data = await response.json();

      const transaction = data.transactions.find((tx: any) => {
        // Find the transaction that has the ticketId in its comment
        const comment = tx.in_msg?.message;

        // We also check the value to ensure the correct amount was sent
        const value = tx.in_msg?.value;
        const requiredAmountNanoTon = 1000000000; // 1 TON in nanoTONs

        return comment === ticketId && value >= requiredAmountNanoTon;
      });
      logger.info(`[PAYMENT_SERVICE] TON payment verification for ticket ID ${ticketId}: ${!!transaction}`);
      return !!transaction;
    } catch (error: any) {
      logger.error(`[PAYMENT_SERVICE] Failed to verify TON payment: ${error.message}`);
      return false;
    }
  }
}
