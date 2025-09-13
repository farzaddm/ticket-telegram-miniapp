import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from "typeorm";
import { Ticket } from "./ticket.entity";

@Entity()
export class User {
  @PrimaryGeneratedColumn("uuid")
  id!: number;

  @Column()
  firstName!: string;

  @Column({ nullable: true })
  lastName!: string;

  @Column({ unique: true })
  telegramId!: string;

  @Column({ nullable: false, unique: true })
  username!: string;

  @Column({ default: 0 })
  yellowTickets!: number;

  @Column()
  totalTicketsBought!: number;

  @Column({ unique: true })
  refralCode!: string;

  @Column({ default: 0 })
  referralsCount!: number;

  @OneToMany(() => Ticket, (ticket) => ticket.user)
  tickets!: Ticket[];
}
