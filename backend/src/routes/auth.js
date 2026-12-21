import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../config/prisma.js";

const router = Router();

const signupSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().trim().min(1, "Name is required").max(80),
});

const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const err = new Error("Server JWT_SECRET is not configured");
    err.statusCode = 500;
    throw err;
  }

  return jwt.sign({ sub: user.id, role: user.role }, secret, {
    expiresIn: "7d",
  });
}

router.post("/signup", async (req, res) => {
  const data = signupSchema.parse(req.body ?? {});

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true },
  });

  if (existing) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  // Always force role to "fan" on the server; never trust client input.
  const user = await prisma.user.create({
    data: {
      email: data.email,
      passwordHash,
      name: data.name,
      role: "fan",
    },
    select: { id: true, email: true, name: true, role: true },
  });

  const token = signToken(user);
  return res.status(201).json({ token, user });
});

router.post("/login", async (req, res) => {
  const data = loginSchema.parse(req.body ?? {});

  const userRecord = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (!userRecord) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const validPassword = await bcrypt.compare(
    data.password,
    userRecord.passwordHash
  );

  if (!validPassword) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const user = {
    id: userRecord.id,
    email: userRecord.email,
    name: userRecord.name,
    role: userRecord.role,
  };

  const token = signToken(user);
  return res.status(200).json({ token, user });
});

export default router;
