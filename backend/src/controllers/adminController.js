import { User } from "../models/User.js";
import { Package } from "../models/Package.js";
import { Departure } from "../models/Departure.js";
import { Booking } from "../models/Booking.js";

function hydrateAdminBooking(booking) {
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
  };
}

export async function getAdminOverview(req, res, next) {
  try {
    const [totalUsers, activePackages, openDepartures, totalBookings, pendingCancellations] =
      await Promise.all([
        User.countDocuments(),
        Package.countDocuments({ isActive: true }),
        Departure.countDocuments({ status: "open" }),
        Booking.countDocuments(),
        Booking.countDocuments({ status: "cancellation_requested" }),
      ]);

    const destinations = await Package.distinct("destination", { isActive: true });

    return res.json({
      metrics: {
        destinations: destinations.length,
        packages: activePackages,
        departures: openDepartures,
        bookings: totalBookings,
        pendingCancellations,
        users: totalUsers,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAdminBookings(req, res, next) {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = String(req.query.status);
    }

    const bookings = await Booking.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("userId", "name email role")
      .populate({
        path: "departureId",
        populate: { path: "packageId" },
      })
      .lean();

    return res.json({ bookings: bookings.map(hydrateAdminBooking) });
  } catch (err) {
    return next(err);
  }
}

export async function updateBookingStatus(req, res, next) {
  try {
    const { status, note } = req.body;
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      {
        $set: { status },
        $push: {
          statusHistory: {
            status,
            note: note || `Updated by ${req.user?.role || "admin"}`,
            changedBy: req.user?.id,
            changedAt: new Date(),
          },
        },
      },
      { new: true }
    )
      .populate("userId", "name email role")
      .populate({
        path: "departureId",
        populate: { path: "packageId" },
      })
      .lean();

    if (!booking) {
      return res.status(404).json({ error: "Booking not found", code: "NOT_FOUND" });
    }

    return res.json({ booking: hydrateAdminBooking(booking) });
  } catch (err) {
    return next(err);
  }
}

export async function listAdminUsers(req, res, next) {
  try {
    const users = await User.find({}, { password: 0, passwordHash: 0 })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const { role } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { role } },
      { new: true, projection: { password: 0, passwordHash: 0 } }
    ).lean();

    if (!user) {
      return res.status(404).json({ error: "User not found", code: "NOT_FOUND" });
    }

    return res.json({ user });
  } catch (err) {
    return next(err);
  }
}