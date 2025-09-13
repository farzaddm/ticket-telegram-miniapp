import { Entity, PrimaryGeneratedColumn, Column } from "typeorm";

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  telegramId!: string;

  @Column({ nullable: true })
  username!: string;

  @Column({ default: 0 })
  yellowTickets!: number;

  @Column({ default: 0 })
  referralsCount!: number;
}
