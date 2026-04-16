// Represents a user's place in the queue for an event
// Status flow: waiting → admitted → reserved → confirmed/expired/abandoned

const mongoose = require("mongoose");

const queueEntrySchema = new mongoose.Schema(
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
    position: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ["waiting", "admitted", "reserved", "confirmed", "expired", "abandoned"],
      default: "waiting",
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    admittedAt: {
      type: Date,
    },
    activeReservation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reservation",
    },
  },
  {
    timestamps: true,
  }
);

// One active entry per user per event (prevents double-joining)
queueEntrySchema.index(
  { user: 1, event: 1 },
  {
    unique: true,
    partialFilterExpression: { 
      status: { $in: ["waiting", "admitted", "reserved"] } 
    }
  }
);

// Fast FIFO ordering lookups
queueEntrySchema.index({ event: 1, status: 1, position: 1 });

module.exports = mongoose.model("QueueEntry", queueEntrySchema);
