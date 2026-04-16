// Queue routes: join, status, leave, SSE stream
// Admin routes: view queue entries, trigger admission, connection stats

const express = require("express");
const router = express.Router();
const { body, param, query } = require("express-validator");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  joinQueue,
  getMyQueueStatus,
  leaveQueue,
  getEventQueue,
  triggerAdmission,
} = require("../controllers/queueController");
const { streamQueueUpdates } = require("../controllers/sseController");
const { getConnectedClientCount, getTotalConnections } = require("../services/sseService");
const validate = require("../middleware/validate");

const eventBodyRule = [
  body("eventId").isMongoId().withMessage("Valid eventId is required"),
];

const eventParamRule = [
  param("eventId").isMongoId().withMessage("Valid eventId is required"),
];

const queueSummaryRules = [
  ...eventParamRule,
  query("limit").optional().isInt({ min: 1, max: 200 }).withMessage("limit must be between 1 and 200"),
];

const connectionRules = [
  query("eventId").optional().isMongoId().withMessage("eventId must be a valid id"),
];

// --- User Routes ---

router.post("/join", protect, eventBodyRule, validate, joinQueue);
router.get("/status/:eventId", protect, eventParamRule, validate, getMyQueueStatus);
router.post("/leave", protect, eventBodyRule, validate, leaveQueue);

// SSE stream — auth via ?token=<jwt> (EventSource can't send headers)
router.get("/stream/:eventId", streamQueueUpdates);

// --- Admin Routes ---

router.get("/event/:eventId", protect, authorizeRoles("admin"), queueSummaryRules, validate, getEventQueue);
router.post("/admit/:eventId", protect, authorizeRoles("admin"), eventParamRule, validate, triggerAdmission);

router.get("/connections", protect, authorizeRoles("admin"), connectionRules, validate, (req, res) => {
  const { eventId } = req.query;
  res.json({
    success: true,
    data: {
      totalConnections: getTotalConnections(),
      eventConnections: eventId ? getConnectedClientCount(eventId) : undefined,
    },
  });
});

module.exports = router;
