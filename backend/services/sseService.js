// Manages SSE (Server-Sent Events) connections for live queue updates
// In-memory registry — pushes real-time queue states to clients without WebSockets

const QueueEntry = require("../models/QueueEntry");

// Client Registry: Maps eventId -> userId -> { res, heartbeatTimer }
const clients = new Map();

// Writes a formatted SSE message to the response stream
const sendSSEMessage = (res, eventName, data) => {
  try {
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(data)}\n`);
    res.write(`id: ${Date.now()}\n`);
    res.write(`\n`);
  } catch (err) {
    console.warn(`[SSE] Write failed: ${err.message}`);
  }
};

// Registers a new client connection and starts heartbeat ping
const registerClient = (req, res, eventId, userId) => {
  const eventKey = eventId.toString();
  const userKey = userId.toString();

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  if (!clients.has(eventKey)) {
    clients.set(eventKey, new Map());
  }

  const existingClient = clients.get(eventKey).get(userKey);
  if (existingClient) {
    clearInterval(existingClient.heartbeatTimer);
    try {
      existingClient.res.end();
    } catch {
      // Ignore stale response errors
    }
  }

  // Send a heartbeat every 25s to keep connection alive behind proxies
  const heartbeatTimer = setInterval(() => {
    try {
      res.write(`: heartbeat ${new Date().toISOString()}\n\n`);
    } catch {
      clearInterval(heartbeatTimer);
    }
  }, 25000);

  clients.get(eventKey).set(userKey, { res, heartbeatTimer });

  console.log(
    `[SSE] Client connected — event: ${eventKey}, user: ${userKey} | ` +
    `Total for event: ${clients.get(eventKey).size}`
  );

  sendInitialState(res, eventId, userId);

  req.on("close", () => {
    clearInterval(heartbeatTimer);
    const eventClients = clients.get(eventKey);
    if (eventClients) {
      eventClients.delete(userKey);
      if (eventClients.size === 0) {
        clients.delete(eventKey);
      }
    }
    console.log(`[SSE] Client disconnected — event: ${eventKey}, user: ${userKey}`);
  });
};

// Sends the user's current status immediately upon connecting
const sendInitialState = async (res, eventId, userId) => {
  try {
    const entry = await QueueEntry.findOne({
      user: userId,
      event: eventId,
      status: { $nin: ["confirmed", "expired", "abandoned"] },
    }).populate("activeReservation", "expiresAt status seatTier quantity totalPrice");

    let aheadInQueue = 0;
    let waitingPosition = entry?.position ?? 0;

    if (entry?.status === "waiting") {
      aheadInQueue = await QueueEntry.countDocuments({
        event: eventId,
        status: "waiting",
        position: { $lt: entry.position },
      });
      waitingPosition = aheadInQueue + 1;
    }

    sendSSEMessage(res, "connected", {
      type: "connected",
      message: "SSE connection established. Listening for queue updates.",
      userState: entry
        ? {
            position: waitingPosition,
            status: entry.status,
            aheadInQueue,
            admittedAt: entry.admittedAt,
            reservation: entry.activeReservation || null,
          }
        : null,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error(`[SSE] sendInitialState error: ${err.message}`);
  }
};

// Iterates connected clients for an event and pushes personalized queue state
const broadcastQueueUpdate = async (eventId) => {
  const eventKey = eventId.toString();
  const eventClients = clients.get(eventKey);

  if (!eventClients || eventClients.size === 0) return;

  const [waitingCount, admittedCount, reservedCount] = await Promise.all([
    QueueEntry.countDocuments({ event: eventId, status: "waiting" }),
    QueueEntry.countDocuments({ event: eventId, status: "admitted" }),
    QueueEntry.countDocuments({ event: eventId, status: "reserved" }),
  ]);

  const eventStats = { waitingCount, admittedCount, reservedCount };

  for (const [userKey, client] of eventClients) {
    try {
      const entry = await QueueEntry.findOne({
        user: userKey,
        event: eventId,
        status: { $nin: ["confirmed", "expired", "abandoned"] },
      }).populate("activeReservation", "expiresAt status seatTier quantity totalPrice");

      let aheadInQueue = 0;
      let waitingPosition = entry?.position ?? 0;

      if (entry?.status === "waiting") {
        aheadInQueue = await QueueEntry.countDocuments({
          event: eventId,
          status: "waiting",
          position: { $lt: entry.position },
        });
        waitingPosition = aheadInQueue + 1;
      }

      let sseEventName = "queue_update";
      if (entry?.status === "admitted") sseEventName = "admitted";
      else if (entry?.status === "reserved") sseEventName = "reserved";
      else if (!entry) sseEventName = "queue_ended";

      const payload = {
        type: sseEventName,
        eventStats,
        userState: entry
          ? {
              position: waitingPosition,
              status: entry.status,
              aheadInQueue,
              admittedAt: entry.admittedAt,
              reservation: entry.activeReservation || null,
            }
          : null,
        timestamp: new Date().toISOString(),
      };

      sendSSEMessage(client.res, sseEventName, payload);
    } catch (err) {
      console.error(`[SSE] broadcast error for user ${userKey}: ${err.message}`);
    }
  }
};

// Returns number of connected clients for a specific event
const getConnectedClientCount = (eventId) => {
  const eventClients = clients.get(eventId?.toString());
  return eventClients ? eventClients.size : 0;
};

// Returns total number of active SSE connections across all events
const getTotalConnections = () => {
  let total = 0;
  for (const eventClients of clients.values()) {
    total += eventClients.size;
  }
  return total;
};

module.exports = {
  registerClient,
  broadcastQueueUpdate,
  sendSSEMessage,
  getConnectedClientCount,
  getTotalConnections,
};
