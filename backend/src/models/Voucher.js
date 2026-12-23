import mongoose from "mongoose";

const voucherSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, unique: true },
    status: { type: String, enum: ["issued", "invalidated"], default: "issued" },
    issuedAt: { type: Date, default: Date.now },
    invalidatedAt: { type: Date },
    reason: { type: String },
  },
  { timestamps: true }
);

export const Voucher = mongoose.model("Voucher", voucherSchema);
