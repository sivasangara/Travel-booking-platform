import { Router } from "express";
import { z } from "zod";
import { register, login } from "../controllers/authController.js";
import { getPackageById, searchDepartures } from "../controllers/catalogController.js";
import { quoteBooking, createBooking, listMyBookings, cancelBooking, verifyVoucher } from "../controllers/bookingController.js";
import { getAdminOverview, listAdminBookings, updateBookingStatus, listAdminUsers, updateUserRole } from "../controllers/adminController.js";
import { Package } from "../models/Package.js";
import { Destination } from "../models/Destination.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const idParam = z.object({ params: z.object({ id: z.string().min(1) }) });

const pkgBody = z.object({
  id: z.string().trim().min(1).optional(),
  title: z.string().trim().min(2),
  stateName: z.string().trim().min(2),
  durationDays: z.coerce.number().int().min(1),
  durationNights: z.coerce.number().int().min(0),
  priceINR: z.coerce.number().min(0),
  image: z.string().optional().default(""),
  summary: z.string().optional().default(""),
});

const pkgFilter = (id) => ({
  $or: [/^[0-9a-fA-F]{24}$/.test(id) ? { _id: id } : null, { id }].filter(Boolean),
});

const destBody = z.object({
  id: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2),
  stateName: z.string().trim().min(2),
  region: z.string().trim().optional().default("North"),
  category: z.string().trim().optional().default("heritage"),
  image: z.string().optional().default(""),
  summary: z.string().optional().default(""),
});

const destFilter = (id) => ({
  $or: [/^[0-9a-fA-F]{24}$/.test(id) ? { _id: id } : null, { id }].filter(Boolean),
});

router.post(
  "/auth/register",
  validate(z.object({ body: z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8) }) })),
  register
);
router.post(
  "/auth/login",
  validate(z.object({ body: z.object({ email: z.string().email(), password: z.string().min(1) }) })),
  login
);

// Public catalog read (MongoDB source of truth)
router.get("/destinations", async (req, res, next) => {
  try {
    const destinations = await Destination.find({ isActive: { $ne: false } })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ destinations });
  } catch (err) {
    next(err);
  }
});

router.get("/packages", async (req, res, next) => {
  try {
    const docs = await Package.find({ isActive: { $ne: false } })
      .sort({ createdAt: -1 })
      .lean();
    const packages = docs.map((p) => ({
      ...p,
      stateName: p.stateName || p.destination || "",
      priceINR: p.basePricePerTraveler ?? 0,
      status: p.isActive === false ? "inactive" : "active",
    }));
    res.json({ packages });
  } catch (err) {
    next(err);
  }
});

router.get("/packages/:id", async (req, res, next) => {
  try {
    const rawId = req.params.id;
    const doc = await Package.findOne({
      $or: [
        /^[0-9a-fA-F]{24}$/.test(rawId) ? { _id: rawId } : null,
        { id: rawId },
      ].filter(Boolean),
    }).lean();

    if (!doc) {
      return res.status(404).json({ error: "Package not found." });
    }

    const pkg = {
      ...doc,
      id: doc.id || String(doc._id),
      stateName: doc.stateName || doc.destination || "",
      priceINR: doc.priceINR ?? doc.basePricePerTraveler ?? 0,
      durationDays: doc.durationDays ?? 5,
      durationNights: doc.durationNights ?? 4,
      itinerary: Array.isArray(doc.itinerary) ? doc.itinerary : [],
    };

    res.json({ package: pkg });
  } catch (err) {
    next(err);
  }
});
router.get("/departures", searchDepartures);
router.get("/vouchers/:code", verifyVoucher);

router.post(
  "/bookings/quote",
  requireAuth,
  validate(z.object({ body: z.object({ departureId: z.string().min(1), seatCount: z.number().int().min(1).max(50) }) })),
  quoteBooking
);
router.post(
  "/bookings",
  requireAuth,
  validate(z.object({ body: z.object({ departureId: z.string().min(1), travelers: z.array(z.object({ fullName: z.string().min(2), email: z.string().email(), passportOrId: z.string().min(3) })).min(1) }) })),
  createBooking
);
router.get("/bookings/me", requireAuth, listMyBookings);
router.post(
  "/bookings/:id/cancel",
  requireAuth,
  validate(idParam.extend({ body: z.object({ reason: z.string().optional() }) })),
  cancelBooking
);

// Admin routes (staff + superuser)
router.use("/admin", requireAuth, requireRole("staff", "superuser"));
router.get("/admin/overview", getAdminOverview);

router.get("/admin/packages", async (req, res, next) => {
  try {
    const docs = await Package.find().sort({ createdAt: -1 }).lean();
    const packages = docs.map((p) => ({
      ...p,
      stateName: p.stateName || p.destination || "",
      priceINR: p.basePricePerTraveler ?? 0,
      status: p.isActive === false ? "inactive" : "active",
    }));
    res.json({ packages });
  } catch (err) {
    next(err);
  }
});

router.post("/admin/packages", validate(z.object({ body: pkgBody })), async (req, res, next) => {
  try {
    const b = req.body;
    const created = await Package.create({
      ...(b.id ? { id: b.id } : {}),
      destination: b.stateName,
      stateName: b.stateName,
      title: b.title,
      summary: b.summary || `${b.title} (${b.durationDays}D / ${b.durationNights}N)`,
      durationDays: b.durationDays,
      durationNights: b.durationNights,
      image: b.image,
      basePricePerTraveler: b.priceINR,
      currency: "INR",
      isActive: true,
    });
    res.status(201).json({ package: created });
  } catch (err) {
    if (err?.code === 11000) return res.status(409).json({ error: "A package with that ID already exists." });
    next(err);
  }
});

router.put(
  "/admin/packages/:id",
  validate(idParam.extend({ body: pkgBody.omit({ id: true }).partial() })),
  async (req, res, next) => {
    try {
      const b = req.body;
      const updates = {
        ...(b.title !== undefined ? { title: b.title } : {}),
        ...(b.stateName !== undefined ? { stateName: b.stateName, destination: b.stateName } : {}),
        ...(b.durationDays !== undefined ? { durationDays: b.durationDays } : {}),
        ...(b.durationNights !== undefined ? { durationNights: b.durationNights } : {}),
        ...(b.priceINR !== undefined ? { basePricePerTraveler: b.priceINR } : {}),
        ...(b.image !== undefined ? { image: b.image } : {}),
        ...(b.summary !== undefined ? { summary: b.summary } : {}),
      };

      const updated = await Package.findOneAndUpdate(
        pkgFilter(req.params.id),
        { $set: updates },
        { new: true, runValidators: true }
      ).lean();
      if (!updated) return res.status(404).json({ error: "Package not found." });
      res.json({ package: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete("/admin/packages/:id", validate(idParam), async (req, res, next) => {
  try {
    const deleted = await Package.findOneAndDelete(pkgFilter(req.params.id)).lean();
    if (!deleted) return res.status(404).json({ error: "Package not found." });
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

router.get("/admin/destinations", async (req, res, next) => {
  try {
    const destinations = await Destination.find().sort({ createdAt: -1 }).lean();
    res.json({ destinations });
  } catch (err) {
    next(err);
  }
});

router.post("/admin/destinations", validate(z.object({ body: destBody })), async (req, res, next) => {
  try {
    const created = await Destination.create(req.body);
    res.status(201).json({ destination: created });
  } catch (err) {
    if (err?.code === 11000) return res.status(409).json({ error: "A destination with that ID already exists." });
    next(err);
  }
});

router.put(
  "/admin/destinations/:id",
  validate(idParam.extend({ body: destBody.omit({ id: true }).partial() })),
  async (req, res, next) => {
    try {
      const updated = await Destination.findOneAndUpdate(
        destFilter(req.params.id),
        { $set: req.body },
        { new: true, runValidators: true }
      ).lean();
      if (!updated) return res.status(404).json({ error: "Destination not found." });
      res.json({ destination: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete("/admin/destinations/:id", validate(idParam), async (req, res, next) => {
  try {
    const deleted = await Destination.findOneAndDelete(destFilter(req.params.id)).lean();
    if (!deleted) return res.status(404).json({ error: "Destination not found." });
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

router.get("/admin/bookings", listAdminBookings);
router.patch(
  "/admin/bookings/:id/status",
  validate(idParam.extend({ body: z.object({ status: z.enum(["pending", "confirmed", "cancellation_requested", "cancelled"]) }) })),
  updateBookingStatus
);

// Superuser-only routes
router.get("/admin/users", requireRole("superuser"), listAdminUsers);
router.patch(
  "/admin/users/:id/role",
  requireRole("superuser"),
  validate(idParam.extend({ body: z.object({ role: z.enum(["user", "staff", "superuser"]) }) })),
  updateUserRole
);

export default router;