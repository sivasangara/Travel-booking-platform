import mongoose from "mongoose";

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: "" },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    departureId: { type: mongoose.Schema.Types.ObjectId, ref: "Departure", required: true, index: true },
    travelers: [
      {
        fullName: { type: String, required: true, trim: true },
        email: { type: String, required: true, trim: true },
        passportOrId: { type: String, required: true, trim: true },
      },
    ],
    seatCount: { type: Number, required: true, min: 1 },
    priceBreakdown: {
      unitPrice: { type: Number, required: true },
      subtotal: { type: Number, required: true },
      serviceFee: { type: Number, required: true },
      total: { type: Number, required: true },
      currency: { type: String, default: "USD" },
    },
    status: {
      type: String,
      enum: ["reserved", "cancellation_requested", "cancelled"],
      default: "reserved",
    },
    statusHistory: [statusHistorySchema],
  },
  { timestamps: true }
);

export const Booking = mongoose.model("Booking", bookingSchema);
