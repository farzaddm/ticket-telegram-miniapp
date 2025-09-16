import { Entity, Column, OneToMany, PrimaryColumn } from "typeorm";
import { Purchase } from "./purchase.entity";

@Entity()
export class User {
  @PrimaryColumn()
  telegramId!: string;

  @Column({ nullable: true })
  firstName!: string;

  @Column({ nullable: true })
  lastName!: string;


  @Column({ nullable: true })
  username!: string;

  @Column({ default: 0 })
  yellowTickets!: number;

  @Column({ default: 0 })
  totalTicketsBought!: number;

  @Column({ unique: true })
  refralCode!: string;

  @Column({ default: 0 })
  referralsCount!: number;

  @Column({ nullable: true })
  walletAddress!: string;

  @OneToMany(() => Purchase, (purchase) => purchase.user)
  purchases!: Purchase[];
}
