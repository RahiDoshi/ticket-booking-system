// Handles user-facing queue operations: join, check status, and leave
// Also handles admin operations: view queue entries and trigger admission

const Event = require("../models/Event");
const queueService = require("../services/queueService");

// POST /api/queue/join — join the queue for an event (idempotent)
const joinQueue = async (req, res, next) => {
  try {
    const { eventId } = req.body;
    if (!eventId) {
      return res.status(400).json({ success: false, message: "eventId is required." });
    }

    const event = await Event.findOne({ _id: eventId, isActive: true })
      .select("title date venue availableSeats seatTiers queueEnabled");
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found or inactive." });
    }

    if (event.availableSeats === 0) {
      return res.status(400).json({ success: false, message: "This event is sold out." });
    }

    if (event.queueEnabled === false) {
      return res.status(400).json({ success: false, message: "Queue is disabled for this event. Book directly." });
    }

    const { entry, alreadyInQueue } = await queueService.joinQueue(req.user._id, eventId);

    const statusMessages = {
      admitted:  "You have been admitted! You can now reserve your seats.",
      reserved:  "You already have an active reservation. Please complete your checkout.",
      waiting:   `You are in position ${entry.position} in the queue. Please wait.`,
    };

    res.status(200).json({
      success: true,
      message: alreadyInQueue
        ? "You are already in the queue."
        : (statusMessages[entry.status] ?? "Joined the queue."),
      data: {
        queueEntryId: entry._id,
        position: entry.position,
        status: entry.status,
        joinedAt: entry.joinedAt,
        admittedAt: entry.admittedAt,
        activeReservation: entry.activeReservation ?? null,
        nextStep:
          entry.status === "admitted"
            ? "Call POST /api/tickets/reserve to hold your seats."
            : entry.status === "reserved"
            ? "Complete your booking at POST /api/tickets/confirm/:reservationId."
            : `You are #${entry.position} in line. Check back soon.`,
        event: {
          id: event._id,
          title: event.title,
          date: event.date,
          venue: event.venue,
          availableSeats: event.availableSeats,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/queue/status/:eventId — get your current position and status
const getMyQueueStatus = async (req, res, next) => {
  try {
    const result = await queueService.getQueueStatus(req.user._id, req.params.eventId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "You are not currently in the queue for this event.",
      });
    }

    const { entry, aheadInQueue } = result;

    const nextStepMap = {
      waiting: `${aheadInQueue} user(s) ahead of you. Please check back.`,
      admitted: "You are admitted! Call POST /api/tickets/reserve now.",
      reserved: `Reservation active. Confirm before ${entry.activeReservation?.expiresAt}. Call POST /api/tickets/confirm/:reservationId.`,
    };

    res.status(200).json({
      success: true,
      data: {
        queueEntryId: entry._id,
        position: entry.position,
        status: entry.status,
        aheadInQueue: entry.status === "waiting" ? aheadInQueue : undefined,
        admittedAt: entry.admittedAt,
        reservation: entry.activeReservation || null,
        nextStep: nextStepMap[entry.status],
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/queue/leave — voluntarily leave the queue
const leaveQueue = async (req, res, next) => {
  try {
    const { eventId } = req.body;
    if (!eventId) {
      return res.status(400).json({ success: false, message: "eventId is required." });
    }
    await queueService.leaveQueue(req.user._id, eventId);
    res.status(200).json({
      success: true,
      message: "You have left the queue. Any pending reservation has been cancelled.",
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/queue/event/:eventId — admin: view full queue for an event
const getEventQueue = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const summary = await queueService.getEventQueueSummary(req.params.eventId, limit);

    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
};

// POST /api/queue/admit/:eventId — admin: manually trigger next admission batch
const triggerAdmission = async (req, res, next) => {
  try {
    await queueService.sweepExpiredReservations(req.params.eventId);
    const admitted = await queueService.admitNextBatch(req.params.eventId);

    res.status(200).json({
      success: true,
      message: `Admission sweep complete. ${admitted} user(s) admitted.`,
      data: { admitted },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { joinQueue, getMyQueueStatus, leaveQueue, getEventQueue, triggerAdmission };
