// Handles the SSE stream endpoint for real-time queue updates
// Authenticates via query param token since EventSource cannot send headers

const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Event = require("../models/Event");
const {
  registerClient,
  getConnectedClientCount,
} = require("../services/sseService");

// GET /api/queue/stream/:eventId?token=<jwt>
// Opens a persistent SSE connection — response stays open until client disconnects
const streamQueueUpdates = async (req, res) => {
  const { eventId } = req.params;

  // Manual JWT auth (EventSource can't send Authorization header)
  const token = req.query.token;
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication token required as query param: ?token=<jwt>",
    });
  }

  let currentUser;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    currentUser = await User.findById(decoded.id).select("-password");
    if (!currentUser) {
      return res.status(401).json({ success: false, message: "User not found." });
    }
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid or expired token." });
  }

  const event = await Event.findOne({ _id: eventId, isActive: true }).select("title");
  if (!event) {
    return res.status(404).json({ success: false, message: "Event not found or inactive." });
  }

  // Hand off to SSE service — it owns the response from here
  registerClient(req, res, eventId, currentUser._id);

  console.log(
    `[SSE] Stream opened — event: "${event.title}" | ` +
    `user: ${currentUser.name} | ` +
    `total connected: ${getConnectedClientCount(eventId)}`
  );
};

module.exports = { streamQueueUpdates };
