// Ticket routes: reserve → confirm booking flow, plus ticket management
// Important: specific routes (/my, /reservation/:id) must come before /:id/cancel

const express = require("express");
const router = express.Router();
const { body, param, query } = require("express-validator");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const {
  reserve,
  confirm,
  getReservation,
  getMyTickets,
  cancelTicket,
  getAllTickets,
} = require("../controllers/ticketController");

const reserveRules = [
  body("eventId").isMongoId().withMessage("Valid eventId is required"),
  body("seatTier").notEmpty().withMessage("seatTier is required"),
  body("quantity")
    .isInt({ min: 1, max: 10 })
    .withMessage("quantity must be between 1 and 10"),
];

const reservationIdParamRule = [
  param("reservationId").isMongoId().withMessage("Valid reservationId is required"),
];

const idParamRule = [
  param("id").isMongoId().withMessage("Valid id is required"),
];

const ticketListRules = [
  query("page").optional().isInt({ min: 1 }).withMessage("page must be at least 1"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be between 1 and 100"),
  query("eventId").optional().isMongoId().withMessage("eventId must be a valid id"),
  query("status")
    .optional()
    .isIn(["pending", "confirmed", "cancelled", "failed"])
    .withMessage("status must be one of pending, confirmed, cancelled, failed"),
];

// Step 1: Reserve seats (returns reservationId + 10-min countdown)
router.post("/reserve", protect, reserveRules, validate, reserve);

// Step 2: Confirm reservation (creates the permanent Ticket)
router.post("/confirm/:reservationId", protect, reservationIdParamRule, validate, confirm);

// Check reservation status
router.get("/reservation/:id", protect, idParamRule, validate, getReservation);

// User's tickets
router.get("/my", protect, getMyTickets);
router.patch("/:id/cancel", protect, idParamRule, validate, cancelTicket);

// Admin: all tickets
router.get("/", protect, authorizeRoles("admin"), ticketListRules, validate, getAllTickets);

module.exports = router;
