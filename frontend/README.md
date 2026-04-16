# TicketHub Frontend

A heavily animated, dynamic React SPA built with Vite and TailwindCSS acting as the frontend client for the TicketHub queue-booking system.

## Setup & Running

1. **Install modules:**
   ```bash
   npm install
   ```

2. **Boot the client:**
   ```bash
   npm run dev
   ```

## Architecture

- **Connections:** All API requests natively target `/api/...` and bypass CORS organically thanks to local `vite.config.js` proxy mappings securely delegating traffic to `http://localhost:5000`.
- **Framework:** React + Vite
- **Styling:** TailwindCSS
