import bcrypt from "bcryptjs";
import { connectDb } from "../config/db.js";
import { User } from "../models/User.js";
import { Package } from "../models/Package.js";
import { Departure } from "../models/Departure.js";

async function seed() {
  await connectDb();
  await Promise.all([User.deleteMany({}), Package.deleteMany({}), Departure.deleteMany({})]);

  const hash = await bcrypt.hash("DemoPass123!", 10);
  await User.insertMany([
    { name: "Demo Traveler", email: "traveler@example.test", passwordHash: hash, role: "traveler" },
    { name: "Demo Operator", email: "operator@example.test", passwordHash: hash, role: "operator" },
  ]);

  const [pkg] = await Package.insertMany([
    {
      destination: "Kyoto, Japan",
      title: "Heritage & Gardens Escape",
      summary: "Curated sandbox itinerary with temples, rail passes, and boutique stays.",
      itinerary: [{ day: 1, title: "Arrival", details: "Station transfer and welcome briefing." }],
      basePricePerTraveler: 1200,
      currency: "USD",
    },
  ]);

  await Departure.insertMany([
    {
      packageId: pkg._id,
      departureDate: new Date("2027-04-10T00:00:00Z"),
      returnDate: new Date("2027-04-16T00:00:00Z"),
      totalCapacity: 12,
      bookedSeats: 0,
    },
  ]);

  console.log("Seeded sandbox data");
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
