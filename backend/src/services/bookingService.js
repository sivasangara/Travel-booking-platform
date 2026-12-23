import crypto from "crypto";
import mongoose from "mongoose";
import { Departure } from "../models/Departure.js";
import { Package } from "../models/Package.js";
import { Booking } from "../models/Booking.js";
import { Voucher } from "../models/Voucher.js";

function createHttpError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

export async function calculatePriceBreakdown(departureId, seatCount) {
  const departure = await Departure.findById(departureId);
  if (!departure || departure.status !== "open") {
    throw createHttpError(404, "DEPARTURE_UNAVAILABLE", "Departure is not open for booking");
  }
  const pkg = await Package.findById(departure.packageId);
  if (!pkg || !pkg.isActive) {
    throw createHttpError(404, "PACKAGE_UNAVAILABLE", "Package is not available");
  }

  const unitPrice = departure.priceOverridePerTraveler ?? pkg.basePricePerTraveler;
  const subtotal = Number((unitPrice * seatCount).toFixed(2));
  const serviceFee = Number((subtotal * 0.05).toFixed(2));
  const total = Number((subtotal + serviceFee).toFixed(2));

  return {
    departure,
    pkg,
    breakdown: { unitPrice, subtotal, serviceFee, total, currency: pkg.currency },
  };
}

export async function createBookingWithVoucher({ userId, departureId, travelers }) {
  const seatCount = travelers.length;
  const session = await mongoose.startSession();

  try {
    let createdBooking;
    let createdVoucher;

    await session.withTransaction(async () => {
      const { pkg, breakdown } = await calculatePriceBreakdown(departureId, seatCount);

      const updatedDeparture = await Departure.findOneAndUpdate(
        {
          _id: departureId,
          status: "open",
          $expr: { $lte: [{ $add: ["$bookedSeats", seatCount] }, "$totalCapacity"] },
        },
        { $inc: { bookedSeats: seatCount } },
        { new: true, session }
      );

      if (!updatedDeparture) {
        throw createHttpError(409, "CAPACITY_EXCEEDED", "Not enough seats available for this departure");
      }

      const [booking] = await Booking.create(
        [
          {
            userId,
            departureId,
            travelers,
            seatCount,
            priceBreakdown: { ...breakdown, currency: pkg.currency },
            status: "reserved",
            statusHistory: [{ status: "reserved", note: "Sandbox reservation created", changedBy: userId }],
          },
        ],
        { session }
      );

      const code = `VCH-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      const [voucher] = await Voucher.create(
        [{ code, bookingId: booking._id, status: "issued" }],
        { session }
      );

      createdBooking = booking;
      createdVoucher = voucher;
    });

    return { booking: createdBooking, voucher: createdVoucher };
  } finally {
    await session.endSession();
  }
}

export async function cancelBookingAndInvalidateVoucher({ bookingId, actorId, actorRole, reason }) {
  const session = await mongoose.startSession();

  try {
    let result;
    await session.withTransaction(async () => {
      const booking = await Booking.findById(bookingId).session(session);
      if (!booking) {
        throw createHttpError(404, "BOOKING_NOT_FOUND", "Booking not found");
      }

      const isOwner = booking.userId.toString() === actorId;
      const isOperator = actorRole === "operator" || actorRole === "admin";
      if (!isOwner && !isOperator) {
        throw createHttpError(403, "FORBIDDEN", "Cannot cancel another user's booking");
      }

      if (booking.status === "cancelled") {
        throw createHttpError(409, "ALREADY_CANCELLED", "Booking is already cancelled");
      }

      booking.status = "cancelled";
      booking.statusHistory.push({
        status: "cancelled",
        note: reason || "Cancelled by user/operator",
        changedBy: actorId,
      });
      await booking.save({ session });

      await Departure.findByIdAndUpdate(
        booking.departureId,
        { $inc: { bookedSeats: -booking.seatCount } },
        { session }
      );

      const voucher = await Voucher.findOneAndUpdate(
        { bookingId: booking._id },
        { status: "invalidated", invalidatedAt: new Date(), reason: reason || "Booking cancelled" },
        { new: true, session }
      );

      result = { booking, voucher };
    });

    return result;
  } finally {
    await session.endSession();
  }
}
