// Centralizes all queue management logic so controllers stay thin
// Uses a "lazy sweep" pattern — expired reservations are cleaned up on each request, not by a cron job

const QueueEntry = require("../models/QueueEntry");
const Reservation = require("../models/Reservation");
const Event = require("../models/Event");
const { broadcastQueueUpdate } = require("./sseService");

const ADMIT_WINDOW = parseInt(process.env.ADMIT_WINDOW) || 50;

// Finds expired reservations, returns their seats, and admits the next waiting users
const sweepExpiredReservations = async (eventId) => {
  const now = new Date();

  const expired = await Reservation.find({
    event: eventId,
    status: "pending",
    expiresAt: { $lt: now },
  });

  for (const res of expired) {
    // Atomically claim for expiry to prevent double-restoring seats
    const updatedRes = await Reservation.findOneAndUpdate(
      { _id: res._id, status: "pending" },
      { $set: { status: "expired", expiredAt: now } },
      { new: true }
    );

    if (updatedRes) {
      await Event.findOneAndUpdate(
        { _id: eventId, "seatTiers.name": res.seatTier },
        {
          $inc: {
            availableSeats: res.quantity,
            "seatTiers.$.available": res.quantity,
          },
        }
      );

      await QueueEntry.findByIdAndUpdate(res.queueEntry, {
        status: "expired",
        activeReservation: null,
      });
    }
  }

  // Boot admitted users who didn't reserve within 5 minutes
  const admissionTimeout = new Date(now.getTime() - 5 * 60000);
  await QueueEntry.updateMany(
    {
      event: eventId,
      status: "admitted",
      admittedAt: { $lt: admissionTimeout }
    },
    {
      $set: { status: "abandoned" }
    }
  );

  await admitNextBatch(eventId);
};

// Promotes waiting users to "admitted" to fill freed window slots (FIFO order)
const admitNextBatch = async (eventId) => {
  const activeCount = await QueueEntry.countDocuments({
    event: eventId,
    status: { $in: ["admitted", "reserved"] },
  });

  const spotsAvailable = ADMIT_WINDOW - activeCount;
  if (spotsAvailable <= 0) return 0;

  const toAdmit = await QueueEntry.find({
    event: eventId,
    status: "waiting",
  })
    .sort({ position: 1 })
    .limit(spotsAvailable);

  for (const entry of toAdmit) {
    entry.status = "admitted";
    entry.admittedAt = new Date();
    await entry.save();
  }

  broadcastQueueUpdate(eventId).catch(console.error);
  return toAdmit.length;
};

// Adds a user to the queue. Idempotent — returns existing entry if already queued.
// Three-step pattern:
//   1. Return existing active entry if found
//   2. Reactivate a stale (abandoned/expired) entry
//   3. Create a brand-new entry (with race condition handling)
const joinQueue = async (userId, eventId) => {
  await sweepExpiredReservations(eventId);

  // Step 1: return existing active entry
  const existing = await QueueEntry.findOne({
    user: userId,
    event: eventId,
    status: { $in: ["waiting", "admitted", "reserved"] },
  }).populate("activeReservation", "expiresAt status");

  if (existing) {
    return { entry: existing, alreadyInQueue: true };
  }

  // Compute position and check if user can be admitted immediately
  const maxEntry = await QueueEntry.findOne({ event: eventId })
    .sort({ position: -1 })
    .select("position");

  const position = maxEntry ? maxEntry.position + 1 : 1;

  const activeCount = await QueueEntry.countDocuments({
    event: eventId,
    status: { $in: ["admitted", "reserved"] },
  });
  const isAdmittedImmediately = activeCount < ADMIT_WINDOW;
  const now = new Date();

  const freshFields = {
    position,
    status: isAdmittedImmediately ? "admitted" : "waiting",
    joinedAt: now,
    admittedAt: isAdmittedImmediately ? now : null,
    activeReservation: null,
  };

  // Step 2: reactivate a stale entry instead of creating a duplicate
  const reactivated = await QueueEntry.findOneAndUpdate(
    {
      user: userId,
      event: eventId,
      status: { $in: ["abandoned", "expired"] },
    },
    { $set: freshFields },
    { new: true }
  );

  if (reactivated) {
    broadcastQueueUpdate(eventId).catch(console.error);
    return { entry: reactivated, alreadyInQueue: false };
  }

  // Step 3: create new entry (catch duplicate key from race conditions)
  try {
    const entry = await QueueEntry.create({
      user: userId,
      event: eventId,
      ...freshFields,
    });
    broadcastQueueUpdate(eventId).catch(console.error);
    return { entry, alreadyInQueue: false };
  } catch (err) {
    if (err.code === 11000) {
      const winner = await QueueEntry.findOne({
        user: userId,
        event: eventId,
        status: { $in: ["waiting", "admitted", "reserved"] },
      }).populate("activeReservation", "expiresAt status");
      if (winner) return { entry: winner, alreadyInQueue: true };
    }
    throw err;
  }

};


// Returns user's queue entry and how many people are ahead of them
const getQueueStatus = async (userId, eventId) => {
  await sweepExpiredReservations(eventId);

  const entry = await QueueEntry.findOne({
    user: userId,
    event: eventId,
    status: { $nin: ["confirmed", "expired", "abandoned"] },
  }).populate("activeReservation", "expiresAt status seatTier quantity totalPrice");

  if (!entry) return null;

  let aheadInQueue = 0;
  if (entry.status === "waiting") {
    aheadInQueue = await QueueEntry.countDocuments({
      event: eventId,
      status: "waiting",
      position: { $lt: entry.position },
    });
  }

  return { entry, aheadInQueue };
};

// User explicitly leaves the queue. Cancels any pending reservation and restores seats.
const leaveQueue = async (userId, eventId) => {
  await sweepExpiredReservations(eventId);

  const entry = await QueueEntry.findOne({
    user: userId,
    event: eventId,
    status: { $in: ["waiting", "admitted", "reserved"] },
  });

  if (!entry) throw Object.assign(new Error("You are not in the queue for this event."), { statusCode: 404 });

  if (entry.status === "reserved" && entry.activeReservation) {
    const reservation = await Reservation.findById(entry.activeReservation);
    if (reservation && reservation.status === "pending") {
      await Event.findOneAndUpdate(
        { _id: eventId, "seatTiers.name": reservation.seatTier },
        {
          $inc: {
            availableSeats: reservation.quantity,
            "seatTiers.$.available": reservation.quantity,
          },
        }
      );
      reservation.status = "cancelled";
      await reservation.save();
    }
  }

  entry.status = "abandoned";
  entry.activeReservation = null;
  await entry.save();

  await admitNextBatch(eventId);
  broadcastQueueUpdate(eventId).catch(console.error);

  return entry;
};

// Admin: returns status counts and the first N waiting entries
const getEventQueueSummary = async (eventId, limit = 50) => {
  const [statusCounts, waitingList] = await Promise.all([
    QueueEntry.aggregate([
      { $match: { event: new (require("mongoose").Types.ObjectId)(eventId) } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    QueueEntry.find({ event: eventId, status: "waiting" })
      .sort({ position: 1 })
      .limit(limit)
      .populate("user", "name email")
      .lean(),
  ]);

  const counts = {};
  statusCounts.forEach((s) => (counts[s._id] = s.count));

  return {
    admitWindow: ADMIT_WINDOW,
    statusCounts: counts,
    waitingList,
  };
};

module.exports = {
  joinQueue,
  getQueueStatus,
  leaveQueue,
  getEventQueueSummary,
  sweepExpiredReservations,
  admitNextBatch,
  ADMIT_WINDOW,
};
