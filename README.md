TicketHub: Queue-Enabled Booking System


TicketHub is a full-stack event ticketing platform built with React and Node.js. It supports normal ticket booking for regular events and a virtual waiting room queue for high-demand events. The system prevents double bookings even when many users try to book at the same time.


Tech Stack
• Backend: Node.js, Express.js, MongoDB with Mongoose  
• Frontend: React.js (Vite) with Tailwind CSS  
• Real-time updates: Server-Sent Events (SSE)  
• Authentication: JWT-based authentication  
• Request validation: express-validator  


How to Run the Project


Step 1 — Download and install


git clone <your-repo-link>
cd bookingsystem
cd backend
npm install


cd ../frontend
npm install


Step 2 — Create your environment file


The .env file is not included in the repo due to safety reasons. You need to create it yourself.


Copy backend/.env.example and rename the copy to backend/.env, then fill in the values below.


Step 3 — Start the app


Go into the backend folder and run: npm run dev
The backend starts at http://localhost:5000


Then seed the database with sample events by running: node seedEvents.js


Then go into the frontend folder and run: npm run dev
The frontend starts at http://localhost:5173




Required Environment Variables (backend/.env)


• PORT — The port the backend runs on. Default is 5000.
• MONGO_URI — Your MongoDB connection string. You can get a free one at mongodb.com/cloud/atlas.
• JWT_SECRET — Any random string used to sign login tokens. Example: mysecretkey123
• ADMIT_WINDOW — How many users can be in the checkout stage at the same time. Default is 50.
• CLIENT_URL — The address of the frontend.
Default is http://localhost:5173


Full API Reference


Authentication


POST /api/auth/register — Create a new user account.
POST /api/auth/login — Log in and receive a JWT token.
GET /api/auth/me — Get the currently logged-in user's info.


Events


GET /api/events — Get a list of all events.
GET /api/events/:id — Get details and booking info for one event.
POST /api/events — Create a new event with seat tiers. Admin only.
PUT /api/events/:id — Update an existing event's details or seat inventory. Admin only.
DELETE /api/events/:id — Delete an event. Admin only.


Queue


POST /api/queue/join — Join the waiting room queue for an event.
GET /api/queue/status/:eventId — Get your current position in the queue and whether you have been admitted.
POST /api/queue/leave — Leave the queue.
GET /api/queue/stream/:eventId — Open a live SSE connection to receive real-time queue position updates in the browser.
GET /api/queue/event/:eventId — View the full waiting list for an event. Admin only.
POST /api/queue/admit/:eventId — Manually force the queue to admit the next batch of users. Admin only.
GET /api/queue/connections — View live SSE connection statistics across all events. Admin only.


Reservations and Bookings


POST /api/reserve — Reserve seats for 10 minutes. Only available after being admitted from the queue.
POST /api/bookings — Confirm a booking from an active reservation before it expires.


Tickets


GET /api/tickets/my — View all tickets and bookings for the logged-in user.
PATCH /api/tickets/:id/cancel — Cancel a ticket and return those seats back to the event automatically.
GET /api/tickets/reservation/:id — Check the live status and time remaining on a pending reservation.




Assumptions


1. Users must be logged in to view events, join the queue, or buy tickets. If they are not logged in, the app sends them to the login page first and brings them back to the right page after logging in.


2. Seats are not stored one by one in the database (like Seat A1, Seat A2, etc.) because that would be too slow and expensive at scale. Instead, only the total number of seats and how many are still available are stored. The seat grid on the screen is calculated from that number, so every user always sees the same seat availability at the same time.


3. If a user gets admitted into the checkout stage but closes their browser and does nothing for 5 minutes, they are automatically removed from the queue so the next person in line can come in.


Design Decisions


MongoDB only: The entire queue, reservation logic, and user validation runs on MongoDB.


Dark theme: The UI uses a dark background (#0f172a) with green accents (#22c55e), rounded corners, and smooth hover effects, all built with Tailwind CSS.


Live updates without constant refreshing: The app uses Server-Sent Events (SSE) to push your queue position straight to your browser the moment it changes. If SSE does not work because of a firewall or proxy, the app automatically falls back to checking for updates every 8 seconds so you never lose your place in line.




How Double Booking is Prevented


When you reserve seats, the backend runs a single atomic database operation that decreases the available seat count in one step. This means even if two people try to book the last seat at the exact same moment, the database processes them one at a time. The first person gets the seat. The second person gets an error because the seat count cannot go below zero. This rule is enforced at the database level, not just in code, so it cannot be bypassed.




How Queue Admission Works


When an event is busy, a queue is turned on. The ADMIT_WINDOW setting controls how many users can be in the active checkout stage at the same time. Everyone else waits in line in the order they joined.


When someone finishes buying, leaves the page, times out, or clicks Leave Queue, their spot opens up. The system then looks at who has been waiting the longest and lets in the next group automatically. This is strict first-in, first-out order.




How Live Updates are Delivered


When you are waiting in the queue, the server keeps an open connection to your browser using Server-Sent Events (SSE). Whenever your position changes, the update is pushed directly to your screen without you needing to refresh. You see something like "14 people ahead of you" and it updates on its own. Every 25 seconds the server also sends a small heartbeat signal to keep the connection alive and prevent it from being cut off by network timeouts.




How Expired Reservations and Queue Sessions are Handled


There are no background timers or scheduled jobs running on the server. Instead of that, every time a user does anything that changes the queue (joining, loading the page, buying a ticket, cancelling), the app first checks for any sessions or reservations that have expired and cleans them up before doing anything else. Expired seat holds are removed, those seats are added back to the available count, and the next people in line are let in automatically. This keeps the system clean and fast without needing any separate background process running on the server.


Note on Seeded Events
After running node seedEvents.js, three sample events will be added to your database.
Coldplay: Music of the Spheres World Tour — queue enabled, 300 seats (VIP and General Admission)
Hamilton: The Musical — queue enabled, 50 seats (Orchestra and Mezzanine)
Tech Conference 2026 — queue disabled, 500 seats (Early Bird and Standard)
To test the queue system, open the first two events. To test the normal booking flow without a queue, open the third event.
