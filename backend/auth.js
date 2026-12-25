import express from "express";
import bcrypt from "bcryptjs";

import { get, run } from "./database.js";

const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getUserByEmail(email) {
  return get("SELECT * FROM users WHERE email = ?", [email]);
}

function getUserById(userId) {
  return get("SELECT * FROM users WHERE id = ?", [userId]);
}

async function createCustomer(fullName, email, passwordHash) {
  const result = await run(
    "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'customer')",
    [fullName, email, passwordHash],
  );
  return result.id;
}

function serializeUser(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    isActive: Boolean(user.is_active),
    createdAt: user.created_at,
  };
}

router.post("/register", async (request, response) => {
  try {
    const { fullName, email, password } = request.body || {};
    const cleanName = typeof fullName === "string" ? fullName.trim() : "";
    const cleanEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!cleanName || cleanName.length < 2 || cleanName.length > 100) {
      return response
        .status(400)
        .json({ message: "Please enter your full name." });
    }

    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      return response
        .status(400)
        .json({ message: "Please enter a valid email address." });
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    ) {
      return response.status(400).json({
        message:
          "Password must contain at least 8 characters and at most 72 bytes.",
      });
    }

    const existingUser = await getUserByEmail(cleanEmail);
    if (existingUser) {
      return response
        .status(409)
        .json({ message: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const userId = await createCustomer(cleanName, cleanEmail, passwordHash);
    const newUser = await getUserById(userId);

    await new Promise((resolve, reject) =>
      request.session.regenerate((error) =>
        error ? reject(error) : resolve(),
      ),
    );
    request.session.userId = newUser.id;
    request.session.userRole = newUser.role;

    return response.status(201).json({
      message: "Account created successfully.",
      user: serializeUser(newUser),
    });
  } catch (error) {
    if (
      error.code?.startsWith("SQLITE_CONSTRAINT") &&
      error.message.includes("users.email")
    )
      return response
        .status(409)
        .json({ message: "An account with this email already exists." });
    console.error("Registration failed:", error.message);
    return response.status(500).json({
      message: "Unable to create the account.",
    });
  }
});

router.post("/login", async (request, response) => {
  try {
    const { email, password } = request.body || {};
    const cleanEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      !cleanEmail ||
      typeof password !== "string" ||
      !password ||
      Buffer.byteLength(password) > 72
    ) {
      return response
        .status(401)
        .json({ message: "Incorrect email or password." });
    }

    const user = await getUserByEmail(cleanEmail);
    const passwordMatches =
      user && (await bcrypt.compare(password, user.password_hash));

    if (!passwordMatches) {
      return response
        .status(401)
        .json({ message: "Incorrect email or password." });
    }

    if (!user.is_active) {
      return response
        .status(403)
        .json({ message: "This account has been disabled." });
    }

    await new Promise((resolve, reject) =>
      request.session.regenerate((error) =>
        error ? reject(error) : resolve(),
      ),
    );
    request.session.userId = user.id;
    request.session.userRole = user.role;

    return response.status(200).json({
      message: "Login successful.",
      user: serializeUser(user),
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    return response.status(500).json({
      message: "Unable to log in at this time.",
    });
  }
});
router.post("/logout", (request, response) => {
  request.session.destroy((error) => {
    if (error) {
      return response.status(500).json({
        message: "Unable to log out at this time.",
      });
    }

    response.clearCookie("connect.sid");

    return response.status(200).json({
      message: "You have been signed out.",
    });
  });
});

router.get("/me", async (request, response) => {
  try {
    if (!request.session.userId) {
      return response.status(401).json({
        message: "Please log in.",
      });
    }

    const user = await getUserById(request.session.userId);

    if (!user || !user.is_active) {
      request.session.destroy(() => {});

      return response.status(404).json({
        message: "User account was not found.",
      });
    }

    return response.status(200).json({
      user: serializeUser(user),
    });
  } catch (error) {
    return response.status(500).json({
      message: "Unable to get user information.",
    });
  }
});

export default router;
