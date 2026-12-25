import mongoose from "mongoose";

const destinationSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true, unique: true, sparse: true },
    name: { type: String, required: true, trim: true },
    stateName: { type: String, required: true, trim: true },
    region: { type: String, trim: true, default: "North" },
    category: { type: String, trim: true, default: "heritage" },
    image: { type: String, default: "" },
    summary: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Destination = mongoose.model("Destination", destinationSchema);