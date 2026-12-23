import { Booking } from "../models/Booking.js";
import { Voucher } from "../models/Voucher.js";
import {
  calculatePriceBreakdown,
  createBookingWithVoucher,
  cancelBookingAndInvalidateVoucher,
} from "../services/bookingService.js";

export async function quoteBooking(req, res, next) {
  try {
    const { departureId, seatCount } = req.validated.body;
    const { breakdown } = await calculatePriceBreakdown(departureId, seatCount);
    return res.json({ quote: breakdown });
  } catch (err) {
    return next(err);
  }
}

export async function createBooking(req, res, next) {
  try {
    const { departureId, travelers } = req.validated.body;
    const result = await createBookingWithVoucher({
      userId: req.user.id,
      departureId,
      travelers,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function listMyBookings(req, res, next) {
  try {
    const bookings = await Booking.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    const vouchers = await Voucher.find({ bookingId: { $in: bookings.map((b) => b._id) } }).lean();
    const byBookingId = new Map(vouchers.map((v) => [v.bookingId.toString(), v]));
    return res.json({
      bookings: bookings.map((b) => ({ ...b, voucher: byBookingId.get(b._id.toString()) || null })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelBooking(req, res, next) {
  try {
    const { reason } = req.validated.body;
    const result = await cancelBookingAndInvalidateVoucher({
      bookingId: req.params.id,
      actorId: req.user.id,
      actorRole: req.user.role,
      reason,
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
}

export async function verifyVoucher(req, res, next) {
  try {
    const voucher = await Voucher.findOne({ code: req.params.code.toUpperCase() }).lean();
    if (!voucher) return res.status(404).json({ valid: false, code: "NOT_FOUND" });
    return res.json({ valid: voucher.status === "issued", voucher });
  } catch (err) {
    return next(err);
  }
}
