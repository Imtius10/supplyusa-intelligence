import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { chatRouter } from "./routes/chat.routes.js";

const app:Express = express();

// Security middleware
app.use(helmet());

// Allow frontend requests
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);

// Parse incoming JSON
app.use(express.json());

// Parse URL-encoded data
app.use(express.urlencoded({ extended: true }));

// HTTP request logging
app.use(morgan("dev"));

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "SupplyUSA API is running!",
    timestamp: new Date().toISOString(),
  });
});

// AI Shopping Advisor RAG endpoint
app.use("/api/chat", chatRouter);

export default app;