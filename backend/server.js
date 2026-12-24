import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import session from "express-session";

import authRouter from "./auth.js";
import { initializeDatabase } from "./database.js";
import { requireAuth } from "./middleware/requireAuth.js";
import { seedDemoUsers, seedOperations } from "./seed.js";
import logisticsRouter from "./logistics.js";
dotenv.config();

const app = express();

const PORT = process.env.PORT || 5001;

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json());

app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 1000 * 60 * 60 * 24,
    },
  }),
);

app.use("/api/auth", authRouter);

app.get("/api/health", (request, response) => {
  response.status(200).json({
    message: "Smart Logistics API is running",
  });
});

app.get("/api/dashboard", requireAuth, (request, response) => {
  const messages = {
    admin: "Welcome to the Admin Dashboard",
    customer: "Welcome to the Customer Dashboard",
    warehouse_manager: "Welcome to the Warehouse Dashboard",
    delivery_agent: "Welcome to the Delivery Agent Dashboard",
  };

  response.status(200).json({
    message: messages[request.session.userRole],
    role: request.session.userRole,
  });
});

app.use("/api", logisticsRouter);

app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  const status = error.status || 500;
  if (status >= 500) console.error(error.message);
  response.status(status).json({
    message: status >= 500 ? "Unable to complete this request." : error.message,
  });
});

async function startServer() {
  try {
    await initializeDatabase();
    await seedDemoUsers();
    await seedOperations();

    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
