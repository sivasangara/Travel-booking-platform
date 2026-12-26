import mongoose from "mongoose";

const packageSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true, unique: true, sparse: true },
    destination: { type: String, required: true, trim: true },
    stateName: { type: String, trim: true },
    title: { type: String, required: true, trim: true },
    summary: { type: String, required: true, trim: true },
    durationDays: { type: Number, min: 1, default: 5 },
    durationNights: { type: Number, min: 0, default: 4 },
    image: { type: String, default: "" },
    itinerary: [{ day: Number, title: String, details: String }],
    basePricePerTraveler: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Package = mongoose.model("Package", packageSchema);