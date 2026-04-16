// Represents a confirmed booking — created after a reservation is confirmed
// Links a user to an event with seat tier, price, and payment status

const mongoose = require("mongoose");
const crypto = require("crypto");

const ticketSchema = new mongoose.Schema(
  {
    bookingRef: {
      type: String,
      unique: true,
      default: () =>
        "TKT-" + crypto.randomBytes(5).toString("hex").toUpperCase(),
    },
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
    seatTier: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, "Must book at least 1 ticket"],
      max: [10, "Cannot book more than 10 tickets at once"],
    },
    totalPrice: {
      type: Number,
      required: true,
      min: [0, "Total price cannot be negative"],
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled", "failed"],
      default: "pending",
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "refunded"],
      default: "unpaid",
    },
    queuePosition: {
      type: Number,
    },
    confirmedAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

ticketSchema.index({ user: 1, event: 1 });

module.exports = mongoose.model("Ticket", ticketSchema);
