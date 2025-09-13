import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from "typeorm";
import { Ticket } from "./ticket.entity";

@Entity()
export class Tournament {
  @PrimaryGeneratedColumn("uuid")
  id!: number;

  @Column({ type: "timestamp" })
  startDate!: Date;

  @Column({ default: true })
  status!: boolean;

  @Column({ default: 2500 })
  totalTickets!: number;

  @Column({ default: 0 })
  ticketsSold!: number;

  @OneToMany(() => Ticket, (ticket) => ticket.tournament)
  purchases!: Ticket[];
}
