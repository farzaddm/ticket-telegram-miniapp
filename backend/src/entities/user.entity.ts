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


  @Column({ nullable: false, unique: true })
  username!: string;

  @Column({ default: 0 })
  yellowTickets!: number;

  @Column({ default: 0 })
  totalTicketsBought!: number;

  @Column({ unique: true })
  refralCode!: string;

  @Column({ default: 0 })
  referralsCount!: number;

  @OneToMany(() => Purchase, (purchase) => purchase.user)
  purchases!: Purchase[];
}
