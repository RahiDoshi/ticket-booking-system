// Defines the Event schema — represents a bookable show/concert
// Tracks seat tiers, availability, and whether queueing is enabled

const mongoose = require("mongoose");

const seatTierSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true, min: [0, "Tier price cannot be negative"] },
  total: { type: Number, required: true, min: [1, "Tier total must be at least 1"] },
  available: { type: Number, required: true, min: [0, "Tier available seats cannot be negative"] },
});

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Event title is required"],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    venue: {
      type: String,
      required: [true, "Venue is required"],
      trim: true,
    },
    date: {
      type: Date,
      required: [true, "Event date is required"],
    },
    totalSeats: {
      type: Number,
      required: true,
      min: [1, "Must have at least 1 seat"],
    },
    availableSeats: {
      type: Number,
      required: true,
      min: [0, "Available seats cannot be negative"],
    },
    seatTiers: [seatTierSchema],
    isActive: {
      type: Boolean,
      default: true,
    },
    queueEnabled: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

eventSchema.virtual("isSoldOut").get(function () {
  return this.availableSeats === 0;
});

eventSchema.set("toJSON", { virtuals: true });
eventSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Event", eventSchema);
