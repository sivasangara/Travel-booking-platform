import dotenv from "dotenv";

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5000",
};

if (!env.mongoUri) {
  throw new Error("MONGODB_URI is required");
}
if (!env.jwtSecret) {
  throw new Error("JWT_SECRET is required");
}
