import { Router, type IRouter } from "express";
import { handleChat } from "../controllers/chat.controller.js";

export const chatRouter: IRouter = Router();

chatRouter.post("/", handleChat);
