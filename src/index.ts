import "reflect-metadata";
import express from "express";
import { AppDataSource } from "./data-source";
import { setupRoutes } from "./routers/index.routes";
import morgan from "morgan";
import logger from "./utils/logger";
import helmet from "helmet";
import { setupSwagger } from "./utils/swagger";
import { checkForTournament } from "./utils/tournamentChecker";
import { Tournament, tournamentStatus } from "./entities/tournament.entity";
import cron from "node-cron";
import cors from "cors";
import path from "path";
import http from "http";
import { Server } from "socket.io";
import dotenv from "dotenv";
dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*", // in prod: set to your frontend domain
  },
});

// Broadcast function
export async function broadcastTournamentState() {
  const repo = AppDataSource.getRepository(Tournament);
  const tournament = await repo.findOne({ where: { status: tournamentStatus.ACTIVE } });
  if (!tournament) return;
  logger.info(`[BROADCAST] Broadcasting tournament state: ${tournament.ticketsSold}/${tournament.totalTickets} tickets sold.`);

  io.emit("tournamentState", {
    totalTickets: tournament.totalTickets,
    ticketsSold: tournament.ticketsSold,
  });
}

// Handle socket connections
io.on("connection", async (socket) => {
  console.log("Client connected:", socket.id);

  // Send current state immediately
  await broadcastTournamentState();

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

app.use("/pictures", express.static(path.join(__dirname, "..", "pictures")));
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT","PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);
console.log(path.join(__dirname, "..", "pictures"));

setupRoutes(app);
setupSwagger(app);


const PORT = process.env.PORT || 3000;
AppDataSource.initialize()
  .then(() => {
    logger.info("Database connected...");
    server.listen(PORT, () => {
      logger.info(`🚀 Server running at http://localhost:${PORT}`);
    });


    // Schedule to run every day at 2:10 AM
    cron.schedule("14 19 * * *", async () => {
      logger.info("Cron job triggered")
      await checkForTournament();
    });
  })
  .catch((err) => {
    logger.error("❌ Error during Data Source initialization:", err);
  });
