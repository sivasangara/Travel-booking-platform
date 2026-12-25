import { Booking } from "../models/Booking.js";
import { Voucher } from "../models/Voucher.js";
import {
  calculatePriceBreakdown,
  createBookingWithVoucher,
  cancelBookingAndInvalidateVoucher,
} from "../services/bookingService.js";

function hydrateBooking(booking, voucher = null) {
  const dep =
    booking?.departureId && typeof booking.departureId === "object"
      ? booking.departureId
      : null;
  const pkg =
    dep?.packageId && typeof dep.packageId === "object"
      ? dep.packageId
      : null;

  const seatCount = Number(
    booking?.seatCount ??
      (Array.isArray(booking?.travelers) ? booking.travelers.length : 0)
  );
  const unitPrice = Number(
    booking?.priceBreakdown?.unitPrice ??
      dep?.priceOverridePerTraveler ??
      pkg?.basePricePerTraveler ??
      0
  );
  const computedSubtotal = Number((unitPrice * seatCount).toFixed(2));
  const computedServiceFee = Number((computedSubtotal * 0.05).toFixed(2));
  const computedTotal = Number((computedSubtotal + computedServiceFee).toFixed(2));

  const rawTotal =
    booking?.priceBreakdown?.total > 0
      ? booking.priceBreakdown.total
      : booking?.estimatedTotalINR ??
        booking?.totalINR ??
        booking?.totalAmountINR ??
        booking?.totalAmount ??
        computedTotal;
  const totalAmount = Number.isFinite(Number(rawTotal)) ? Number(rawTotal) : 0;

  const currency = String(
    booking?.priceBreakdown?.currency ||
      pkg?.currency ||
      booking?.currency ||
      "INR"
  ).toUpperCase();

  return {
    ...booking,
    currency,
    packageTitle: booking?.packageTitle || pkg?.title || "Travel Package",
    stateName: booking?.stateName || pkg?.stateName || pkg?.destination || "",
    departureDate: booking?.departureDate || dep?.departureDate || booking?.createdAt || "",
    estimatedTotalINR: totalAmount,
    totalINR: totalAmount,
    priceBreakdown: {
      unitPrice,
      subtotal: computedSubtotal,
      serviceFee: computedServiceFee,
      total: totalAmount,
      ...(booking?.priceBreakdown || {}),
      currency,
    },
    voucher,
  };
}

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
    const bookingObj = result.booking?.toObject ? result.booking.toObject() : result.booking;
    const voucherObj = result.voucher?.toObject ? result.voucher.toObject() : result.voucher;
    return res.status(201).json({
      ...result,
      booking: hydrateBooking(bookingObj, voucherObj),
    });
  } catch (err) {
    return next(err);
  }
}

export async function listMyBookings(req, res, next) {
  try {
    const bookings = await Booking.find({ userId: req.user.id })
      .populate({
        path: "departureId",
        populate: { path: "packageId" },
      })
      .sort({ createdAt: -1 })
      .lean();

    const vouchers = await Voucher.find({
      bookingId: { $in: bookings.map((b) => b._id) },
    }).lean();
    const byBookingId = new Map(vouchers.map((v) => [v.bookingId.toString(), v]));

    return res.json({
      bookings: bookings.map((b) =>
        hydrateBooking(b, byBookingId.get(b._id.toString()) || null)
      ),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBookingById(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate({
        path: "departureId",
        populate: { path: "packageId" },
      })
      .lean();

    if (!booking) {
      return res.status(404).json({ error: "Booking not found." });
    }

    const isOwner = booking.userId?.toString() === req.user.id;
    const isStaff = ["staff", "superuser", "operator", "admin"].includes(req.user.role);
    if (!isOwner && !isStaff) {
      return res.status(403).json({ error: "Forbidden." });
    }

    const voucher = await Voucher.findOne({ bookingId: booking._id }).lean();
    return res.json({ booking: hydrateBooking(booking, voucher || null) });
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
    const bookingObj = result.booking?.toObject ? result.booking.toObject() : result.booking;
    const voucherObj = result.voucher?.toObject ? result.voucher.toObject() : result.voucher;
    return res.json({
      ...result,
      booking: hydrateBooking(bookingObj, voucherObj),
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyVoucher(req, res, next) {
  try {
    const voucher = await Voucher.findOne({ code: req.params.code.toUpperCase() }).lean();
    if (!voucher) return res.status(404).json({ valid: false, code: "NOT_FOUND" });

    const booking = voucher.bookingId
      ? await Booking.findById(voucher.bookingId)
          .populate({
            path: "departureId",
            populate: { path: "packageId" },
          })
          .lean()
      : null;

    const hydrated = booking ? hydrateBooking(booking, voucher) : null;

    return res.json({
      valid: voucher.status === "issued",
      voucher,
      booking: hydrated,
      packageTitle: hydrated?.packageTitle || "Travel Package",
      stateName: hydrated?.stateName || "India",
      departureDate: hydrated?.departureDate || "",
      estimatedTotalINR: hydrated?.estimatedTotalINR ?? 0,
      currency: hydrated?.currency || "INR",
    });
  } catch (err) {
    return next(err);
  }
}