import bcrypt from "bcryptjs";
import { initializeDatabase, run, get } from "./database.js";
import { seedDemoUsers, seedOperations } from "./seed.js";

function isProduction() {
  return Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
}
function seedEnabled() {
  return (
    process.env.ENABLE_DEMO_DATA === "true" ||
    (!isProduction() && process.env.ENABLE_DEMO_DATA !== "false")
  );
}
export function demoMode() {
  return !isProduction() && seedEnabled();
}

function demoPasswords() {
  if (!isProduction()) return {};
  const passwords = {
    admin: process.env.ADMIN_PASSWORD,
    warehouse_manager: process.env.WAREHOUSE_DEMO_PASSWORD,
    delivery_agent: process.env.AGENT_DEMO_PASSWORD,
    customer: process.env.CUSTOMER_DEMO_PASSWORD,
  };
  if (
    Object.values(passwords).some(
      (password) =>
        !password || password.length < 12 || Buffer.byteLength(password) > 72,
    )
  )
    throw new Error(
      "Configure private passwords for the demo accounts in production.",
    );
  return passwords;
}

let initialization;
export function initializeApplication() {
  if (!initialization) {
    initialization = (async () => {
      if (!process.env.SESSION_SECRET)
        throw new Error("SESSION_SECRET must be configured.");
      if (process.env.VERCEL && process.env.SESSION_SECRET.length < 32)
        throw new Error("Configure a longer production SESSION_SECRET.");
      await initializeDatabase();
      await run("DELETE FROM sessions WHERE expires_at < ?", [Date.now()]);
      if (seedEnabled()) {
        await seedDemoUsers(demoPasswords());
        await seedOperations();
      } else {
        const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const password = process.env.ADMIN_PASSWORD;
        if (email && password) {
          if (password.length < 12 || Buffer.byteLength(password) > 72)
            throw new Error(
              "ADMIN_PASSWORD must be between 12 characters and 72 bytes.",
            );
          const existing = await get(
            "SELECT id, role FROM users WHERE email = ?",
            [email],
          );
          if (existing && existing.role !== "admin")
            throw new Error("ADMIN_EMAIL belongs to a non-admin account.");
          if (!existing)
            await run(
              "INSERT OR IGNORE INTO users(full_name,email,password_hash,role) VALUES (?, ?, ?, 'admin')",
              [
                "LogiFlow Administrator",
                email,
                await bcrypt.hash(password, 12),
              ],
            );
        }
      }
    })().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}
