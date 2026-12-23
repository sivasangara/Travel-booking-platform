import mongoose from "mongoose";

const packageSchema = new mongoose.Schema(
  {
    destination: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    summary: { type: String, required: true },
    itinerary: [{ day: Number, title: String, details: String }],
    basePricePerTraveler: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "USD" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Package = mongoose.model("Package", packageSchema);
