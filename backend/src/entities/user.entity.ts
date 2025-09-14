import { Entity, Column, OneToMany, PrimaryColumn } from "typeorm";
import { Ticket } from "./ticket.entity";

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

  @OneToMany(() => Ticket, (ticket) => ticket.user)
  tickets!: Ticket[];
}
