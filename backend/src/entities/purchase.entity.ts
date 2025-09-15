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
export enum PurchaseStatus {
  PENDING = "pending",
  PAID = "paid",
  FAILED = "failed",
  REFUNDED = "refunded",
}

@Entity()
export class Purchase {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "enum", enum: CurrencyType })
  currency!: string;

  @Column({ type: "enum", enum: PurchaseStatus, default: PurchaseStatus.PENDING })
  status!: PurchaseStatus;

  @Column({default: 1, nullable: false})
  ticketCount!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => User, (user) => user.purchases)
  user!: User;

  @ManyToOne(() => Tournament, (tournament) => tournament.purchases)
  tournament!: Tournament;
}
