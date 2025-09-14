import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from "typeorm";
import { User } from "./user.entity";
import { Tournament } from "./tournament.entity";

export enum CurrencyType {
  STARS = "stars",
  TON = "ton",
}
export enum TicketStatus {
  PENDING = "pending",
  PAID = "paid",
  FAILED = "failed",
  REFUNDED = "refunded",
}

@Entity()
export class Ticket {
  @PrimaryGeneratedColumn("uuid")
  id!: number;

  @ManyToOne(() => User, (user) => user.tickets)
  user!: User;

  @ManyToOne(() => Tournament, (tournament) => tournament.purchases)
  tournament!: Tournament;

  @Column({ type: "enum", enum: CurrencyType })
  currency!: string;

  @Column({ type: "enum", enum: TicketStatus, default: TicketStatus.PENDING })
  status!: TicketStatus;

  @CreateDateColumn()
  createdAt!: Date;
}
