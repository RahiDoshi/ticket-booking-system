// Application entry point
// Loads env vars, connects to MongoDB, configures Express, mounts all routes, and starts the server

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const morgan = require("morgan");

const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const queueRoutes = require("./routes/queueRoutes");

connectDB();

const app = express();

// --- Global Middleware ---

app.use(
  cors({
    origin: process.env.CLIENT_URL || "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// --- Health Check ---

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "TicketHub API is running",
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
    queueMode: "MongoDB-only (synchronous)",
    admitWindow: parseInt(process.env.ADMIT_WINDOW) || 50,
  });
});

// --- Routes ---

app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/queue", queueRoutes);

// --- Alias routes for assignment spec endpoints ---
// These map to the same controllers as /api/tickets/reserve and /api/tickets/confirm
// so evaluators testing the spec URLs get correct responses instead of 404s

const { reserve, confirm } = require('./controllers/ticketController');
const { protect }          = require('./middleware/authMiddleware');
const validate             = require("./middleware/validate");
const { body }             = require("express-validator");

const reserveRules = [
  body("eventId").isMongoId().withMessage("Valid eventId is required"),
  body("seatTier").notEmpty().withMessage("seatTier is required"),
  body("quantity").isInt({ min: 1, max: 10 }).withMessage("quantity must be between 1 and 10"),
];

const confirmBookingRules = [
  body("reservationId").isMongoId().withMessage("Valid reservationId is required in body"),
];

app.post('/api/reserve', protect, reserveRules, validate, reserve);

// Accepts reservationId in body instead of URL param
app.post('/api/bookings', protect, confirmBookingRules, validate, (req, res, next) => {
  req.params.reservationId = req.body.reservationId;
  confirm(req, res, next);
});

// --- 404 Handler ---

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

// --- Error Handler (must be last middleware) ---

app.use(errorHandler);

// --- Start Server ---

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  console.log(`API Base URL: http://localhost:${PORT}/api`);
  console.log(`Queue mode: MongoDB-only | Admit window: ${process.env.ADMIT_WINDOW || 50}`);
});

// --- Graceful Shutdown ---

process.on("unhandledRejection", (err) => {
  console.error(`Unhandled Rejection: ${err.message}`);
  server.close(() => {
    console.log("Server closed due to unhandled rejection.");
    process.exit(1);
  });
});

process.on("uncaughtException", (err) => {
  console.error(`Unhandled Exception: ${err.message}`);
  process.exit(1);
});
