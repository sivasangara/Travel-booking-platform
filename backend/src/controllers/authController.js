import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { env } from "../config/env.js";

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.validated.body;
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(409).json({
        message: "Email already registered",
        error: "Email already registered",
        code: "EMAIL_EXISTS"
      });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role: "traveler" });
    const token = jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, { expiresIn: "1d" });
    return res.status(201).json({ token, user: { id: user._id, name: user.name, role: user.role } });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.validated.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");

    if (!user || !user.passwordHash || typeof user.passwordHash !== "string") {
      return res.status(401).json({
        message: "Incorrect email or password",
        error: "Invalid credentials",
        code: "INVALID_CREDENTIALS"
      });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return res.status(401).json({
        message: "Incorrect email or password",
        error: "Invalid credentials",
        code: "INVALID_CREDENTIALS"
      });
    }

    const token = jwt.sign(
      { sub: user._id.toString(), role: user.role },
      env.jwtSecret,
      { expiresIn: "1d" }
    );
    return res.json({ token, user: { id: user._id, name: user.name, role: user.role } });
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    return next(err);
  }
}