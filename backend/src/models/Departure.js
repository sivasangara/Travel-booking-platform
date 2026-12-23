import mongoose from "mongoose";

const departureSchema = new mongoose.Schema(
  {
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: "Package", required: true, index: true },
    departureDate: { type: Date, required: true },
    returnDate: { type: Date, required: true },
    totalCapacity: { type: Number, required: true, min: 1 },
    bookedSeats: { type: Number, required: true, default: 0, min: 0 },
    priceOverridePerTraveler: { type: Number, min: 0 },
    status: { type: String, enum: ["open", "closed", "cancelled"], default: "open" },
  },
  { timestamps: true }
);

export const Departure = mongoose.model("Departure", departureSchema);
