import { AppDataSource } from "../data-source";
import { CurrencyType, Ticket, TicketStatus } from "../entities/ticket.entity";
import { User } from "../entities/user.entity";

const BOT_TOKEN = process.env.BOT_TOKEN!;
const TON_WALLET = process.env.TON_WALLET!; // your TON wallet address

export class PaymentService {
  private async createStarsInvoice(orderId: string) {
    console.log(BOT_TOKEN);
    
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
    console.log(data)
    if (!data.ok) throw new Error(data.description);
    return data.result as string; // invoice link
  }

  private async createTonLink(orderId: string) {
    const amountTon = 1;
    const nanoTon = Math.floor(amountTon * 1e9);
    return `ton://transfer/${TON_WALLET}?amount=${nanoTon}&text=${orderId}`;
  }

  async createPaymentLink(orderId: string, currency: CurrencyType) {
    if (currency === CurrencyType.STARS) {
      return this.createStarsInvoice(orderId);
    }
    if (currency === CurrencyType.TON) {
      return this.createTonLink(orderId);
    }
    throw new Error("Unsupported currency");
  }

  async verifyPayment(
    orderId: string,
    currency: CurrencyType
  ): Promise<boolean> {
    if (currency === CurrencyType.STARS) {
      const ticketRepo = AppDataSource.getRepository(Ticket);
      const userRepo = AppDataSource.getRepository(User);
      const ticket = await ticketRepo.findOne({
        where: { id: parseInt(orderId) },
        relations: ["user"],
      });
      ticket!.status = TicketStatus.PAID;
      await ticketRepo.save(ticket as Ticket);

      const user = await userRepo.findOne({
        where: { telegramId: ticket?.user.telegramId },
      });
      user!.yellowTickets += 1;
      user!.totalTicketsBought += 1;
      await userRepo.save(user as User);
      return true;
    }
    if (currency === CurrencyType.TON) {
      // TODO: implement tonapi.io check
      return true;
    }
    return false;
  }
}
