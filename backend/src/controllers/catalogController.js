import { Package } from "../models/Package.js";
import { Departure } from "../models/Departure.js";

export async function listPackages(req, res, next) {
  try {
    const filter = { isActive: true };
    if (req.query.destination) {
      filter.destination = new RegExp(String(req.query.destination), "i");
    }
    const packages = await Package.find(filter).lean();
    return res.json({ packages });
  } catch (err) {
    return next(err);
  }
}

export async function getPackageById(req, res, next) {
  try {
    const pkg = await Package.findById(req.params.id).lean();
    if (!pkg) return res.status(404).json({ error: "Package not found", code: "NOT_FOUND" });
    const departures = await Departure.find({ packageId: pkg._id }).sort({ departureDate: 1 }).lean();
    return res.json({ package: pkg, departures });
  } catch (err) {
    return next(err);
  }
}

export async function searchDepartures(req, res, next) {
  try {
    const { packageId, date, travelers } = req.query;
    const filter = { status: "open" };
    if (packageId) filter.packageId = packageId;
    if (date) {
      const start = new Date(String(date));
      const end = new Date(start.getTime() + 86400000);
      filter.departureDate = { $gte: start, $lt: end };
    }
    const rows = await Departure.find(filter).populate("packageId").lean();
    const minSeats = Number(travelers || 1);
    const departures = rows
      .map((d) => ({ ...d, remainingSeats: Math.max(0, d.totalCapacity - d.bookedSeats) }))
      .filter((d) => d.remainingSeats >= minSeats);
    return res.json({ departures });
  } catch (err) {
    return next(err);
  }
}
