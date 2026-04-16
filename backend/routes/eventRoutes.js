// Event routes: CRUD operations for events
// Public: list and view | Admin: create, update, delete

const express = require("express");
const router = express.Router();
const { body, param, query } = require("express-validator");

const {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
} = require("../controllers/eventController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");

const createEventRules = [
  body("title").trim().notEmpty().withMessage("Title is required"),
  body("venue").trim().notEmpty().withMessage("Venue is required"),
  body("date").isISO8601().withMessage("Valid date is required"),
  body("seatTiers")
    .isArray({ min: 1 })
    .withMessage("At least one seat tier is required"),
  body("seatTiers.*.name").notEmpty().withMessage("Tier name is required"),
  body("seatTiers.*.price")
    .isNumeric()
    .withMessage("Tier price must be a number"),
  body("seatTiers.*.total")
    .isInt({ min: 1 })
    .withMessage("Tier total must be at least 1"),
  body("seatTiers.*.available")
    .isInt({ min: 0 })
    .withMessage("Tier available seats must be >= 0"),
];

const eventIdParamRule = [
  param("id").isMongoId().withMessage("Valid event id is required"),
];

const listEventRules = [
  query("page").optional().isInt({ min: 1 }).withMessage("page must be at least 1"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be between 1 and 100"),
  query("search").optional().isString().trim(),
];

const updateEventRules = [
  ...eventIdParamRule,
  body("title").optional().trim().notEmpty().withMessage("Title cannot be empty"),
  body("venue").optional().trim().notEmpty().withMessage("Venue cannot be empty"),
  body("date").optional().isISO8601().withMessage("Valid date is required"),
  body("seatTiers")
    .optional()
    .isArray({ min: 1 })
    .withMessage("At least one seat tier is required"),
  body("seatTiers.*.name").optional().notEmpty().withMessage("Tier name is required"),
  body("seatTiers.*.price")
    .optional()
    .isNumeric()
    .withMessage("Tier price must be a number"),
  body("seatTiers.*.total")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Tier total must be at least 1"),
  body("seatTiers.*.available")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Tier available seats must be >= 0"),
];

router.get("/", listEventRules, validate, getAllEvents);
router.get("/:id", eventIdParamRule, validate, getEventById);

router.post("/", protect, authorizeRoles("admin"), createEventRules, validate, createEvent);
router.put("/:id", protect, authorizeRoles("admin"), updateEventRules, validate, updateEvent);
router.delete("/:id", protect, authorizeRoles("admin"), eventIdParamRule, validate, deleteEvent);

module.exports = router;
