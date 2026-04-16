// Represents a temporary seat hold (10-minute expiry)
// Status flow: pending → confirmed/expired/cancelled

const mongoose = require("mongoose");

const RESERVATION_TTL_MINUTES = 10;

const reservationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    queueEntry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QueueEntry",
      required: false,
    },
    seatTier: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    pricePerSeat: {
      type: Number,
      required: true,
      min: [0, "Price per seat cannot be negative"],
    },
    totalPrice: {
      type: Number,
      required: true,
      min: [0, "Total price cannot be negative"],
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "expired", "cancelled"],
      default: "pending",
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + RESERVATION_TTL_MINUTES * 60 * 1000),
    },
    confirmedTicket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
    },
    expiredAt: { type: Date },
    confirmedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Fast lookups for expiry sweeps
reservationSchema.index({ event: 1, status: 1, expiresAt: 1 });

reservationSchema.statics.TTL_MINUTES = RESERVATION_TTL_MINUTES;

module.exports = mongoose.model("Reservation", reservationSchema);
