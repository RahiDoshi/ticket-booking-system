// Handles CRUD operations for events
// Public users can list/view events; only admins can create, update, or delete

const Event = require("../models/Event");

// POST /api/events — admin only
const createEvent = async (req, res, next) => {
  try {
    const { title, description, venue, date, seatTiers } = req.body;

    const totalSeats = seatTiers.reduce((sum, t) => sum + t.total, 0);
    const availableSeats = seatTiers.reduce((sum, t) => sum + t.available, 0);

    const event = await Event.create({
      title,
      description,
      venue,
      date,
      seatTiers,
      totalSeats,
      availableSeats,
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, data: event });
  } catch (error) {
    next(error);
  }
};

// GET /api/events — public, with pagination and optional search
const getAllEvents = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const skip = (page - 1) * limit;

    const filter = { isActive: true };
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { venue: { $regex: search, $options: "i" } },
      ];
    }

    const [events, total] = await Promise.all([
      Event.find(filter)
        .sort({ date: 1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Event.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: events,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/events/:id — public
const getEventById = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate("createdBy", "name email")
      .lean({ virtuals: true });

    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    res.status(200).json({ success: true, data: event });
  } catch (error) {
    next(error);
  }
};

// PUT /api/events/:id — admin only
const updateEvent = async (req, res, next) => {
  try {
    const updateData = { ...req.body };

    if (updateData.seatTiers) {
      updateData.totalSeats = updateData.seatTiers.reduce(
        (sum, tier) => sum + tier.total,
        0
      );
      updateData.availableSeats = updateData.seatTiers.reduce(
        (sum, tier) => sum + tier.available,
        0
      );
    }

    const event = await Event.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    res.status(200).json({ success: true, data: event });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/events/:id — admin only, soft delete
const deleteEvent = async (req, res, next) => {
  try {
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }

    res.status(200).json({ success: true, message: "Event deactivated successfully." });
  } catch (error) {
    next(error);
  }
};

module.exports = { createEvent, getAllEvents, getEventById, updateEvent, deleteEvent };
