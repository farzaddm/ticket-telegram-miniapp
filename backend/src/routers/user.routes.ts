import express from "express";
import { UserController } from "../controllers/user.controller";

const router = express.Router();

router.get("/:id/buy", UserController.buyTicket);

export default router;