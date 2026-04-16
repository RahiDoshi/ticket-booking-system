# TicketHub: Queue-Enabled Booking System

TicketHub is a full-stack, enterprise-style event ticketing platform built with **React** and **Node.js (Express)**. It features a robust, real-time queueing system, completely preventing double-bookings, even under high-concurrency loads.

### Tech Stack
`React` · `Vite` · `Tailwind CSS` · `Node.js` · `Express` · `MongoDB` · `Mongoose` · `JWT` · `SSE` · `express-validator`

### Key Features
- **JWT Authentication** — Secure login and registration with stateless token-based auth. Unauthenticated users are auto-redirected to login with seamless return-to-page routing.
- **Real-Time Queue System** — FIFO queue with configurable admission window, SSE live updates, and automatic HTTP polling fallback.
- **Deterministic Seat Selection** — Interactive seat grid derived mathematically from backend data, ensuring every client renders identical seat states.
- **10-Minute Checkout Timer** — Reserved seats are held with a live countdown. Expired holds are automatically swept and restocked.
- **My Tickets Dashboard** — View all confirmed bookings and cancel tickets with atomic seat restocking.
- **Live Search** — Debounced (500ms) search across events on the homepage.
- **Input Validation** — Server-side request validation using `express-validator`.
- **Database Seeder** — One-command data population via `node seedEvents.js`.



## 🚀 Setup Guide for Interviewers

This project is designed to be "plug-and-play". Follow these steps to get the system running locally:

### 1. Clone & Install
```bash
# Clone the repository
git clone <your-repo-link>
cd bookingsystem

# Install Backend Dependencies
cd backend
npm install

# Install Frontend Dependencies
cd ../frontend
npm install
```

### 2. Environment Configuration
The `.env` file is **not included** in the repo for security. You need to create one:
1.  Copy `backend/.env.example` to `backend/.env`.
2.  **Database**: Create a free MongoDB Atlas cluster at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas), then paste your connection string into `MONGO_URI`.
3.  **JWT_SECRET**: Set this to any random string (e.g. `mysecretkey123`).

### 3. Run & Seed
1.  **Start Backend**: In `backend/`, run `npm run dev` (Runs on http://localhost:5000).
2.  **Seed Data**: In `backend/`, run `node seedEvents.js`. This populates your unique database instance with real event data.
3.  **Start Frontend**: In `frontend/`, run `npm run dev` (Runs on http://localhost:5173).

---

## ⚙️ Required Environment Variables (backend/.env)

| Variable | Description |
| :--- | :--- |
| `PORT` | Local port for the Express server (Default: 5000) |
| `MONGO_URI` | Your MongoDB connection string (Local or Atlas) |
| `JWT_SECRET` | Secret key for signing tokens |
| `ADMIT_WINDOW` | Limits concurrent users in the checkout phase (Default: 50) |
| `CLIENT_URL` | URL of the frontend for CORS (Default: http://localhost:5173) |


*(Note: Email services have been aggressively stripped via user request because they are overkill for the current MVP, so SMTP env vars are no longer needed).*

---

## 🤔 Assumptions Made

1. **Logged-In Users Only**: Accessing the main event booking page, joining the queue, or buying tickets relies exclusively on a user being authenticated. Unauthenticated users are hard-redirected back to login using the `?returnTo=/event/:id` pattern.
2. **Synchronous Math over Iterative Seat Modeling**: We assume that storing every individual seat document (Seat A1, Seat A2... Seat Z10) is extremely expensive for database read/write IO at scale. Instead, we calculate strict limits (`total`, `available`) mathematically. Seat "States" (Booked vs Free) are reconstructed deterministically row-major on the frontend, ensuring every client renders the exact same seat map synchronously when seats deplete. 
3. **Ghost Users**: Users who get admitted to select seats but then close their browser (abandonment) are swept and evicted after exactly 5 minutes of total inactivity to keep the queue line constantly moving. 

---

## 🏛 Design Decisions

* **Database Choice (MongoDB-Only)**: The entire queue, reservation logic, and user validation is natively run on MongoDB. No secondary cache instances (like Redis) or memory brokers (like RabbitMQ) are introduced. This reduces moving parts, severely shrinks overhead, and lowers infrastructure cost without sacrificing reliability.
* **Component-Level Dark Theme**: We implemented an elegant Dark Theme based around `#0f172a` backgrounds, emerald accents (`#22c55e`), rounded borders, smooth hovers, and strict Tailwind styling variables.
* **Progressive Enhancement over Polling**: Implemented a two-tier real-time pipeline. Primary connectivity is Server-Sent Events (SSE). If strict firewall or proxy configurations break SSE pipes, an automatic 8-second fallback triggers an HTTP long-polling script to retain the user's live position in line without interruption.

---

## 🛡 How Double Booking is Prevented

Double booking is definitively prevented directly on the database query layer utilizing **MongoDB Atomicity (`$inc`)**.

Inside the `/reserve` endpoint:
1. We pass `{ $inc: { availableSeats: -quantity, "seatTiers.$.available": -quantity } }`. 
2. This atomic decrease operates blindly across race-conditions. 
3. On the Mongoose Event schema level, a hard validation lock exists `min: [0, 'Cannot be negative']`.
4. If two users attempt to reserve the very last seat at the exact same millisecond, the MongoDB operation will execute in sequence mechanically. The first resolves and updates `available` to `0`. The second attempts to decrease `0` by `-1`, immediately triggering a strict Mongo `ValidationError`, safely booting the second user without dropping the database state below `0`.

---

## 🚦 How Queue Admission Works

When an event triggers high-concurrency mode (`queueEnabled = true`), the Queue kicks in.

The entire queue's speed limit is controlled by the `ADMIT_WINDOW` variable. This represents the total concurrent number of users allowed to actively select and reserve seats. 
* Example: If `ADMIT_WINDOW = 50`, the queue holds everyone else back until there is room. 
* Whenever an admitted user completes their checkout, abandons the website, expires, or clicks "Leave Queue", it opens up an empty slot in the window. 
* The backend strictly calculates `spotsAvailable = ADMIT_WINDOW - active_checkout_users`. 
* It will then execute a `QueueEntry.find({ status: 'waiting' }).sort({ position: 1 }).limit(spotsAvailable)` to sequentially suck in the next eligible batch of users in true First-In-First-Out (FIFO) logic, converting them to `admitted`.

---

## 📡 How Live Updates are Delivered

Real-time streaming pushes queue positions directly to the client browser without overloading the API.
* **Server-Sent Events (SSE)**: We open a one-way HTML5 `EventSource` text stream via the endpoint `GET /api/queue/stream/:eventId`. 
* Whenever important database properties mutate (like `admitNextBatch` being called), a global `broadcastQueueUpdate()` is triggered.
* Every connected SSE browser parses the updated data array and gets instantly pushed its new personalized `{"aheadInQueue": 14, "status": "waiting"}` metric. 
* A strict 25-second `{"type": "heartbeat"}` guarantees the TCP connection is never forcefully dropped by AWS/Nginx proxy timeouts. 

---

## 🧹 How Expired Reservations and Queue Sessions are Handled

Background servers and cron jobs are notoriously brittle data bottlenecks. Instead of a background worker, we engineered this application using "**Lazy Evaluation / Sweeping**". 

There are zero background timers running queue drops on the Node.JS server.
Instead, we implemented a synchronous `sweepExpiredReservations(eventId)` function.
1. Every time any user does anything that mutates the queues line (Joining the queue, loading the queue state, buying a ticket, dropping a ticket) the sweep function is synchronously forced up front. 
2. It fetches all "expired" pending transactions (`expiresAt < new Date()`), completely nukes their holds, returns the atomic integer quantity back into the `.available` column in MongoDB, and forces an `admitNextBatch()` call locally to fill up the slots it just emptied.
3. This creates a highly performant, auto-cleaning pipeline that cleans the event room upon every single request, meaning expired sessions literally never clog the actual admission limits.
