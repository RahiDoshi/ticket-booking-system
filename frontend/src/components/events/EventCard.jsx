import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const EventCard = ({ event }) => {
  const { _id, title, venue, date, availableSeats, totalSeats, isSoldOut, queueEnabled } = event;
  const { isAuthenticated } = useAuth();
  const targetLink = isAuthenticated ? `/event/${_id}` : `/login?returnTo=/event/${_id}`;

  const eventDate = new Date(date).toLocaleDateString(undefined, {
    weekday: 'short', month: 'long', day: 'numeric',
  });

  const percentLeft = totalSeats > 0 ? Math.round((availableSeats / totalSeats) * 100) : 0;
  const isRunningLow = percentLeft > 0 && percentLeft < 20;

  return (
    <div className="group relative bg-[#1e293b] rounded-xl border border-[#334155] shadow-lg shadow-black/20 hover:shadow-xl hover:shadow-emerald-500/5 transition-all duration-300 ease-in-out hover:-translate-y-2 hover:border-emerald-500/30 overflow-hidden flex flex-col h-full">

      {/* Animated top gradient accent line */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-green-400 to-emerald-600 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-out" />

      <div className="p-6 flex flex-col flex-grow">

        {/* ── Badges ────────────────────────────────────────────────────────── */}
        <div className="flex justify-between items-start mb-5">
          {/* Queue badge — hidden by request */}
          {/*
          {queueEnabled !== false ? (
            <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-green-600 px-3 py-1.5 rounded-xl text-xs font-bold text-white shadow-md shadow-emerald-500/30">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Queue
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 bg-slate-700 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold">
              Direct
            </span>
          )}
          */}
          <div aria-hidden="true" />

          {/* Availability badge */}
          {isSoldOut ? (
            <span className="bg-rose-500/15 text-rose-400 px-3 py-1.5 rounded-lg text-xs font-bold ring-1 ring-rose-500/30">
              Sold Out
            </span>
          ) : isRunningLow ? (
            <span className="bg-amber-500/15 text-amber-400 px-3 py-1.5 rounded-lg text-xs font-bold ring-1 ring-amber-500/30 animate-pulse">
              Selling Fast
            </span>
          ) : (
            <span className="bg-emerald-500/15 text-emerald-400 px-3 py-1.5 rounded-lg text-xs font-bold ring-1 ring-emerald-500/30">
              Available
            </span>
          )}
        </div>

        {/* ── Content ───────────────────────────────────────────────────────── */}
        <div className="flex-grow">
          <h3 className="text-xl sm:text-2xl font-extrabold text-slate-100 mb-3 leading-tight group-hover:text-emerald-400 transition-colors duration-300">
            {title}
          </h3>

          <div className="space-y-2 text-sm text-slate-400 font-medium">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              {eventDate}
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {venue}
            </div>
          </div>
        </div>

        {/* ── Footer ────────────────────────────────────────────────────────── */}
        <div className="mt-7 pt-5 border-t border-[#334155]">

          {/* Seat availability bar */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
                Seats Available
              </span>
              <span className={`text-sm font-black ${isSoldOut ? 'text-slate-500' : 'text-slate-200'}`}>
                {availableSeats}
                <span className="text-xs font-medium text-slate-500"> / {totalSeats}</span>
              </span>
            </div>
            {/* Progress bar */}
            <div className="h-1.5 bg-[#334155] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  isSoldOut
                    ? 'w-0 bg-slate-600'
                    : isRunningLow
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: isSoldOut ? '0%' : `${percentLeft}%` }}
              />
            </div>
          </div>

          {/* CTA — using Link directly, not Link+button */}
          <Link
            to={isSoldOut ? '#' : targetLink}
            onClick={isSoldOut ? (e) => e.preventDefault() : undefined}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm transition-all duration-200 ease-in-out ${
              isSoldOut
                ? 'bg-[#334155] text-slate-500 cursor-not-allowed pointer-events-none'
                : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500 hover:text-white hover:shadow-lg hover:shadow-emerald-500/20 active:scale-95'
            }`}
            aria-disabled={isSoldOut}
          >
            {isSoldOut ? (
              'Unavailable'
            ) : (
              <>
                {queueEnabled !== false ? 'Join Queue' : 'Book Now'}
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </>
            )}
          </Link>
        </div>

      </div>
    </div>
  );
};

export default EventCard;
