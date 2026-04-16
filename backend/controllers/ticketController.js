// Handles the two-step booking flow: reserve → confirm
// Also provides ticket management (view, cancel) and admin listing

const mongoose = require("mongoose");
const Event = require("../models/Event");
const Ticket = require("../models/Ticket");
const Reservation = require("../models/Reservation");
const QueueEntry = require("../models/QueueEntry");

const { sweepExpiredReservations, admitNextBatch } = require("../services/queueService");
const { broadcastQueueUpdate } = require("../services/sseService");

// POST /api/tickets/reserve
const reserve = async (req, res, next) => {
  try {
    const { eventId, seatTier, quantity } = req.body;

    // Clean up expired holds first so released seats become available
    await sweepExpiredReservations(eventId);

    const event = await Event.findOne({ _id: eventId, isActive: true });
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found." });
    }

    let queueEntry = null;

    // Skip queue check if queueing is disabled for this event
    if (event.queueEnabled !== false) {
      queueEntry = await QueueEntry.findOne({
        user: req.user._id,
        event: eventId,
        status: "admitted",
      });

      if (!queueEntry) {
        return res.status(403).json({
          success: false,
          message: "You are not currently admitted for this event. Join the queue and wait for admission.",
        });
      }
    }

    const tier = event.seatTiers.find((t) => t.name === seatTier);
    if (!tier) {
      return res.status(400).json({
        success: false,
        message: `Seat tier '${seatTier}' does not exist for this event.`,
      });
    }

    if (tier.available < quantity) {
      return res.status(400).json({
        success: false,
        message: `Only ${tier.available} seat(s) available in tier '${seatTier}'.`,
      });
    }

    // Atomic decrement using $elemMatch to ensure tier name AND availability
    // are checked on the SAME array element (prevents cross-tier bugs)
    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        seatTiers: {
          $elemMatch: {
            name: seatTier,
            available: { $gte: quantity },
          },
        },
      },
      {
        $inc: {
          availableSeats: -quantity,
          "seatTiers.$.available": -quantity,
        },
      },
      { new: true }
    );

    if (!updatedEvent) {
      return res.status(409).json({
        success: false,
        message: "Could not reserve seats — another reservation took the last spots.",
      });
    }

    const reservation = await Reservation.create({
      user: req.user._id,
      event: eventId,
      queueEntry: queueEntry ? queueEntry._id : null,
      seatTier,
      quantity,
      pricePerSeat: tier.price,
      totalPrice: tier.price * quantity,
    });

    if (queueEntry) {
      queueEntry.status = "reserved";
      queueEntry.activeReservation = reservation._id;
      await queueEntry.save();
      broadcastQueueUpdate(eventId).catch(console.error);
    }

    res.status(201).json({
      success: true,
      message: `${quantity} seat(s) reserved. You have 10 minutes to confirm.`,
      data: {
        reservationId: reservation._id,
        seatTier,
        quantity,
        pricePerSeat: tier.price,
        totalPrice: reservation.totalPrice,
        expiresAt: reservation.expiresAt,
        timeRemainingSeconds: Math.round((reservation.expiresAt - Date.now()) / 1000),
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/tickets/confirm/:reservationId
// Uses a MongoDB transaction so reservation update + ticket creation are atomic.
// If ticket creation fails, the reservation stays "pending" automatically.
const confirm = async (req, res, next) => {
  const { reservationId } = req.params;

  if (!reservationId) {
    return res.status(400).json({ success: false, message: "reservationId is required." });
  }

  // Read-only validation (safe outside transaction)
  let reservation;
  try {
    reservation = await Reservation.findById(reservationId).populate("event");
  } catch (error) {
    return next(error);
  }

  if (!reservation) {
    return res.status(404).json({ success: false, message: "Reservation not found." });
  }
  if (reservation.user.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: "Access denied." });
  }
  if (reservation.status === "confirmed") {
    return res.status(400).json({
      success: false,
      message: "Already confirmed.",
      ticketId: reservation.confirmedTicket,
    });
  }
  if (reservation.status === "expired") {
    return res.status(410).json({ success: false, message: "Reservation has expired." });
  }

  // All writes happen in a single transaction session
  const session = await mongoose.connection.startSession();

  let ticket;
  let committedReservation;

  try {
    await session.withTransaction(async () => {
      // Step 1: Atomically mark reservation as confirmed (also checks expiry)
      committedReservation = await Reservation.findOneAndUpdate(
        {
          _id: reservationId,
          status: "pending",
          expiresAt: { $gt: new Date() },
        },
        { $set: { status: "confirmed", confirmedAt: new Date() } },
        { new: true, session }
      ).populate("event");

      if (!committedReservation) {
        const err = new Error("RESERVATION_UNAVAILABLE");
        err.isOperational = true;
        throw err;
      }

      // Step 2: Create the permanent ticket
      const [created] = await Ticket.create(
        [
          {
            user: req.user._id,
            event: committedReservation.event._id,
            seatTier: committedReservation.seatTier,
            quantity: committedReservation.quantity,
            totalPrice: committedReservation.totalPrice,
            status: "confirmed",
            paymentStatus: "paid",
            confirmedAt: new Date(),
          },
        ],
        { session }
      );
      ticket = created;

      // Step 3: Link ticket back to the reservation
      await Reservation.findByIdAndUpdate(
        committedReservation._id,
        { $set: { confirmedTicket: ticket._id } },
        { session }
      );
    });

    // Post-commit: update queue state (non-critical, fire-and-forget)
    if (reservation.event.queueEnabled !== false && reservation.queueEntry) {
      await QueueEntry.findByIdAndUpdate(reservation.queueEntry, {
        status: "confirmed",
        activeReservation: null,
      });
      await admitNextBatch(reservation.event._id);
      broadcastQueueUpdate(reservation.event._id).catch(console.error);
    }

    return res.status(201).json({
      success: true,
      message: "Booking confirmed!",
      data: { ticketId: ticket._id, ...ticket.toObject() },
    });
  } catch (err) {
    if (err.message === "RESERVATION_UNAVAILABLE") {
      const current = await Reservation.findById(reservationId).select("status expiresAt");
      if (!current || current.status === "expired" || new Date() > current.expiresAt) {
        return res.status(410).json({ success: false, message: "Reservation has expired." });
      }
      return res.status(409).json({ success: false, message: "Reservation was just taken by another request." });
    }
    next(err);
  } finally {
    await session.endSession();
  }
};

// GET /api/tickets/reservation/:id
const getReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id)
      .populate("event", "title date venue");

    if (!reservation) return res.status(404).json({ success: false, message: "Reservation not found." });
    if (reservation.user.toString() !== req.user._id.toString()) return res.status(403).json({ success: false, message: "Access denied." });

    const timeRemainingMs = reservation.expiresAt - new Date();
    res.status(200).json({
      success: true,
      data: { ...reservation.toObject(), timeRemainingSeconds: timeRemainingMs <= 0 ? 0 : Math.round(timeRemainingMs / 1000), isExpired: timeRemainingMs <= 0 },
    });
  } catch (error) { next(error); }
};

// GET /api/tickets/my — get all tickets for the logged-in user
const getMyTickets = async (req, res, next) => {
  try {
    const tickets = await Ticket.find({ user: req.user._id })
      .populate("event", "title date venue")
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: tickets.length, data: tickets });
  } catch (error) { next(error); }
};

// PATCH /api/tickets/:id/cancel — cancel a confirmed ticket and restore seats
const cancelTicket = async (req, res, next) => {
  try {
    const ticket = await Ticket.findById(req.params.id).populate("event");

    if (!ticket) {
      return res.status(404).json({ success: false, message: "Ticket not found." });
    }

    if (ticket.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    if (ticket.status === "cancelled") {
      return res.status(400).json({ success: false, message: "Ticket is already cancelled." });
    }
    if (ticket.status !== "confirmed") {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a ticket with status '${ticket.status}'.`,
      });
    }

    // Atomically restore seats back to the event
    const restoredEvent = await Event.findOneAndUpdate(
      { _id: ticket.event._id, "seatTiers.name": ticket.seatTier },
      {
        $inc: {
          availableSeats: ticket.quantity,
          "seatTiers.$.available": ticket.quantity,
        },
      },
      { new: true }
    );

    if (!restoredEvent) {
      console.warn(`[cancelTicket] Event ${ticket.event._id} not found during seat restore.`);
    }

    ticket.status = "cancelled";
    ticket.cancelledAt = new Date();
    await ticket.save();

    res.status(200).json({
      success: true,
      message: "Ticket cancelled successfully. Your seats have been released.",
      data: { ticketId: ticket._id, bookingRef: ticket.bookingRef, cancelledAt: ticket.cancelledAt },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/tickets/ — admin: paginated list of all tickets
const getAllTickets = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip  = (page - 1) * limit;

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.eventId) filter.event = req.query.eventId;

    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate("user",  "name email")
        .populate("event", "title date venue")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Ticket.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: tickets,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
        limit,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { reserve, confirm, getReservation, getMyTickets, cancelTicket, getAllTickets };
