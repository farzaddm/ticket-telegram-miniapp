import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from "typeorm";
import { Ticket } from "./ticket.entity";

export enum tournamentStatus {
  ACTIVE = "active",
  FINISHED = "finished"
}

@Entity()
export class Tournament {
  @PrimaryGeneratedColumn("uuid")
  id!: number;

  @Column({ type: "timestamp" })
  startDate!: Date;

  @Column({ type: "enum", enum: tournamentStatus, default: tournamentStatus.ACTIVE })
  status!: tournamentStatus;

  @Column({ default: 2500 })
  totalTickets!: number;

  @Column({ default: 0 })
  ticketsSold!: number;

  @OneToMany(() => Ticket, (ticket) => ticket.tournament)
  purchases!: Ticket[];
}
