import { Router } from "express";
import { z } from "zod";
import { register, login } from "../controllers/authController.js";
import { listPackages, getPackageById, searchDepartures } from "../controllers/catalogController.js";
import { quoteBooking, createBooking, listMyBookings, cancelBooking, verifyVoucher } from "../controllers/bookingController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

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

router.get("/packages", listPackages);
router.get("/packages/:id", getPackageById);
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
  validate(
    z.object({
      body: z.object({
        departureId: z.string().min(1),
        travelers: z
          .array(
            z.object({
              fullName: z.string().min(2),
              email: z.string().email(),
              passportOrId: z.string().min(3),
            })
          )
          .min(1),
      }),
    })
  ),
  createBooking
);
router.get("/bookings/me", requireAuth, listMyBookings);
router.post(
  "/bookings/:id/cancel",
  requireAuth,
  validate(z.object({ params: z.object({ id: z.string().min(1) }), body: z.object({ reason: z.string().optional() }) })),
  cancelBooking
);

export default router;
