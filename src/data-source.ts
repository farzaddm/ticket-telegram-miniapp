import "reflect-metadata";
import { DataSource } from "typeorm";
import { User } from "./entities/user.entity";
import * as dotenv from "dotenv";
import { Purchase } from "./entities/purchase.entity";
import { Tournament } from "./entities/tournament.entity";
dotenv.config();

export const AppDataSource = new DataSource({
  type: "postgres",
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : 5432,
  username: process.env.DB_USERNAME || "postgres",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE_NAME,
  synchronize: false,
  entities: [User, Purchase, Tournament],
  migrations: [__dirname + "/migration/*.ts"],
  subscribers: [],
});