import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from "typeorm";
import { Purchase } from "./purchase.entity";

export enum tournamentStatus {
  ACTIVE = "active",
  FINISHED = "finished"
}

@Entity()
export class Tournament {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "timestamp" })
  startDate!: Date;

  @Column({ type: "enum", enum: tournamentStatus, default: tournamentStatus.ACTIVE })
  status!: tournamentStatus;

  @Column({ default: 2500 })
  totalTickets!: number;

  @Column({ default: 0 })
  ticketsSold!: number;

  @Column({ type: "float", default: 1 })
  ton!: number;

  @Column({ type: "float", default: 222 })
  star!: number;

  @Column({ default: false})
  isClosed!: boolean;

  @OneToMany(() => Purchase, (ticket) => ticket.tournament)
  purchases!: Purchase[];
}
