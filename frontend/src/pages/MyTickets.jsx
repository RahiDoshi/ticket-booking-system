import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/axios';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// ─── Status badge ─────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const map = {
    confirmed: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    pending:   'bg-amber-500/15  text-amber-400  border-amber-500/30',
    cancelled: 'bg-rose-500/15   text-rose-400   border-rose-500/30',
    failed:    'bg-slate-500/15  text-slate-400  border-slate-500/30',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${map[status] ?? map.failed}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${status === 'confirmed' ? 'bg-emerald-500' : status === 'pending' ? 'bg-amber-400' : 'bg-rose-400'}`} />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
};

// ─── Single Ticket Card ───────────────────────────────────────────────────────
const TicketCard = ({ ticket }) => {
  const eventTitle = ticket.event?.title ?? 'Event';
  const eventDate  = ticket.event?.date;

  return (
    <div className="group bg-[#1e293b] rounded-xl border border-[#334155] shadow-lg shadow-black/20 hover:shadow-xl hover:shadow-emerald-500/5 hover:-translate-y-1 transition-all duration-300 ease-in-out overflow-hidden">

      {/* Top accent bar — colour changes with status */}
      <div className={`h-1 w-full ${ticket.status === 'confirmed' ? 'bg-gradient-to-r from-emerald-500 to-green-500' : ticket.status === 'cancelled' ? 'bg-rose-500' : 'bg-gradient-to-r from-emerald-500 to-green-400'}`} />

      <div className="p-6 sm:p-8">

        {/* ── Header row ─────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            {/* Ticket icon */}
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0 group-hover:bg-emerald-500/20 transition-colors duration-300">
              <svg className="w-6 h-6 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-100 leading-tight">{eventTitle}</h3>
              {eventDate && (
                <p className="text-sm text-slate-400 font-medium mt-0.5 flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  {formatDate(eventDate)}
                </p>
              )}
            </div>
          </div>
          <StatusBadge status={ticket.status} />
        </div>

        {/* ── Detail grid ────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">

          {/* Booking ID */}
          <div className="col-span-2 sm:col-span-2 bg-[#0f172a] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Booking ID</p>
            <p className="font-mono font-bold text-slate-200 text-sm tracking-wide">{ticket.bookingRef ?? ticket._id.slice(-8).toUpperCase()}</p>
          </div>

          {/* Seats */}
          <div className="bg-[#0f172a] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Seats</p>
            <p className="font-black text-2xl text-slate-100">{ticket.quantity}</p>
          </div>

          {/* Tier */}
          <div className="bg-[#0f172a] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Tier</p>
            <p className="font-bold text-slate-200 text-sm">{ticket.seatTier}</p>
          </div>

        </div>

        {/* ── Footer row ─────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between pt-5 border-t border-[#334155]">
          <div className="text-sm text-slate-500 font-medium">
            <span className="text-xs uppercase tracking-wider mr-1">Booked</span>
            {formatDateTime(ticket.confirmedAt ?? ticket.createdAt)}
          </div>
          <div className="text-right">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Total Paid</span>
            <span className="text-2xl font-black text-emerald-400">₹{ticket.totalPrice}</span>
          </div>
        </div>

      </div>
    </div>
  );
};

// ─── Page ─────────────────────────────────────────────────────────────────────
const MyTickets = () => {
  const [tickets, setTickets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/tickets/my')
      .then((res) => {
        if (res.data.success) {
          setTickets(res.data.data);
        } else {
          setError('Failed to load tickets.');
        }
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Could not reach the server.');
      })
      .finally(() => setIsLoading(false));
  }, []);

  // ── Loading ───────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 border-4 border-[#334155] rounded-full" />
          <div className="absolute inset-0 border-4 border-emerald-500 rounded-full border-t-transparent animate-spin" />
        </div>
        <p className="text-emerald-400 font-semibold animate-pulse">Loading your tickets…</p>
      </div>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-8 text-center max-w-lg mx-auto mt-16">
        <h3 className="text-lg font-bold mb-1 text-slate-100">Could not load tickets</h3>
        <p className="text-rose-400/80 mb-6">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="bg-[#1e293b] text-rose-400 border border-rose-500/30 px-6 py-2 rounded-xl font-bold hover:bg-rose-500/10 transition-all duration-200 ease-in-out"
        >
          Try Again
        </button>
      </div>
    );
  }

  // ── Empty ─────────────────────────────────────────────────────────────────
  if (tickets.length === 0) {
    return (
      <div className="max-w-2xl mx-auto mt-16 text-center animate-in fade-in zoom-in-95 duration-500">
        <div className="bg-[#1e293b] rounded-xl border border-[#334155] shadow-xl shadow-black/20 p-14">
          <div className="w-20 h-20 bg-[#334155] rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-9 h-9 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
            </svg>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-100 mb-3">No tickets yet</h2>
          <p className="text-slate-400 mb-8">You haven't confirmed any bookings. Browse upcoming events to get started.</p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-emerald-600 to-green-600 shadow-lg shadow-emerald-500/20 hover:-translate-y-0.5 transition-all duration-200 ease-in-out"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Browse Events
          </Link>
        </div>
      </div>
    );
  }

  // ── Tickets list ──────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto py-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-br from-slate-100 via-emerald-200 to-green-300 pb-2">
            My Tickets
          </h1>
          <p className="text-slate-400 font-medium mt-2">
            {tickets.length} booking{tickets.length !== 1 ? 's' : ''} found
          </p>
        </div>
        <Link
          to="/"
          className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all duration-200 ease-in-out"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Book More
        </Link>
      </div>

      {/* Cards */}
      <div className="space-y-6">
        {tickets.map((ticket) => (
          <TicketCard key={ticket._id} ticket={ticket} />
        ))}
      </div>

    </div>
  );
};

export default MyTickets;
