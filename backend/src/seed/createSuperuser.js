import bcrypt from "bcryptjs";
import { connectDb } from "../config/db.js";
import { User } from "../models/User.js";

async function run() {
  const email = process.env.SUPERUSER_EMAIL;
  const password = process.env.SUPERUSER_PASSWORD;
  const name = process.env.SUPERUSER_NAME || "Admin";

  if (!email || !password) {
    throw new Error("Set SUPERUSER_EMAIL and SUPERUSER_PASSWORD");
  }

  await connectDb();
  const passwordHash = await bcrypt.hash(password, 10);
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOneAndUpdate(
    { email: normalizedEmail },
    { $set: { name, email: normalizedEmail, passwordHash, role: "superuser" } },
    { upsert: true, new: true }
  );

  console.log("Superuser ready:", user.email, user.role);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});