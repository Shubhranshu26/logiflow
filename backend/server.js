import express from "express";
import cors from "cors";
import "dotenv/config";
import session from "express-session";

import authRouter from "./auth.js";
import { DatabaseSessionStore } from "./sessionStore.js";
import { demoMode, initializeApplication } from "./bootstrap.js";
import { requireAuth } from "./middleware/requireAuth.js";
import logisticsRouter from "./logistics.js";
import operationsRouter from "./operations.js";

const app = express();

const PORT = process.env.PORT || 5001;
const secureCookies =
  Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
if (secureCookies) app.set("trust proxy", 1);

app.use("/api", (request, response, next) => {
  response.set("Cache-Control", "no-store");
  initializeApplication().then(
    () => next(),
    (error) => {
      console.error("Logistics initialization failed:", error.message);
      response
        .status(503)
        .json({
          message:
            "The logistics service is temporarily unavailable. Please try again later.",
        });
    },
  );
});

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json());

app.use(
  session({
    secret: process.env.SESSION_SECRET || "unconfigured-secret",
    store: new DatabaseSessionStore(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookies,
      maxAge: 1000 * 60 * 60 * 24,
    },
  }),
);

app.use("/api/auth", authRouter);

app.get("/api/health", (request, response) => {
  response.status(200).json({
    message: "Smart Logistics API is running",
    demoAccounts: demoMode(),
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

app.use("/api/operations", operationsRouter);
app.use("/api", logisticsRouter);

app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  const status = error.status || 500;
  if (status >= 500) console.error(error.message);
  response.status(status).json({
    message: status >= 500 ? "Unable to complete this request." : error.message,
  });
});

export default app;

if (!process.env.VERCEL) {
  initializeApplication()
    .then(() => {
      const server = app.listen(PORT, () =>
        console.log(
          `Server is running at http://localhost:${server.address().port}`,
        ),
      );
    })
    .catch((error) => {
      console.error("Server startup failed:", error.message);
      process.exit(1);
    });
}
