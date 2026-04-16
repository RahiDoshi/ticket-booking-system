import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../utils/axios';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatTime = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// ─── Sub-components ────────────────────────────────────────────────────────────

const InlineError = ({ message, onDismiss }) => (
  <div className="flex items-start justify-between gap-3 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl px-5 py-4 mb-6 animate-in fade-in slide-in-from-top-1 duration-300">
    <div className="flex items-start gap-3">
      <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <p className="text-sm font-semibold leading-relaxed">{message}</p>
    </div>
    {onDismiss && (
      <button onClick={onDismiss} className="shrink-0 text-rose-500 hover:text-rose-300 transition-colors">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    )}
  </div>
);

// ─── Success Screen ────────────────────────────────────────────────────────────
const SuccessScreen = ({ ticketData, reservation }) => {
  // Support both ticketData (from confirm response) and reservation (pre-confirmed load)
  const bookingRef = ticketData?.bookingRef ?? ticketData?.ticketId ?? reservation?.reservationId?.slice(-10).toUpperCase();
  const seatTier   = ticketData?.seatTier   ?? reservation?.seatTier;
  const quantity   = ticketData?.quantity   ?? reservation?.quantity;
  const totalPrice = ticketData?.totalPrice ?? reservation?.totalPrice;

  return (
    <div className="max-w-2xl mx-auto mt-10 animate-in fade-in zoom-in-95 duration-700">
      <div className="bg-[#1e293b] rounded-xl p-10 md:p-14 border border-emerald-500/30 shadow-2xl shadow-emerald-500/10 text-center relative overflow-hidden">
        
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl -mr-24 -mt-24 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-56 h-56 bg-green-500/10 rounded-full blur-3xl -ml-16 -mb-16 pointer-events-none" />

        <div className="relative z-10">
          {/* Check icon */}
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-br from-emerald-500 to-green-600 mb-8 border-4 border-emerald-400/20 shadow-xl shadow-emerald-500/20 animate-bounce">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-100 mb-2">
            Booking Confirmed!
          </h1>
          <p className="text-slate-400 text-lg mb-10">
            Your tickets have been secured. See you there!
          </p>

          {/* Ticket details */}
          <div className="bg-[#0f172a] border border-[#334155] rounded-xl p-6 max-w-sm mx-auto shadow-inner text-left space-y-4 mb-10">
            {bookingRef && (
              <div className="flex justify-between items-center pb-3 border-b border-[#334155]">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Booking ID</span>
                <span className="font-mono font-bold text-slate-200 text-sm">{bookingRef}</span>
              </div>
            )}
            {seatTier && (
              <div className="flex justify-between items-center pb-3 border-b border-[#334155]">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tier</span>
                <span className="font-bold text-slate-200">{seatTier}</span>
              </div>
            )}
            {quantity && (
              <div className="flex justify-between items-center pb-3 border-b border-[#334155]">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Seats</span>
                <span className="font-bold text-slate-200">{quantity}</span>
              </div>
            )}
            {totalPrice != null && (
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Paid</span>
                <span className="font-black text-emerald-400 text-lg">₹{totalPrice}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/my-tickets"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-emerald-600 to-green-600 shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30 hover:-translate-y-0.5 transition-all duration-200 ease-in-out"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
              View My Tickets
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-slate-300 bg-[#0f172a] border border-[#334155] hover:bg-[#334155] hover:-translate-y-0.5 transition-all duration-200 ease-in-out"
            >
              Browse Events
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Expired Screen ────────────────────────────────────────────────────────────
const ExpiredScreen = ({ eventId }) => (
  <div className="max-w-2xl mx-auto mt-10 animate-in fade-in zoom-in-95 duration-500">
    <div className="bg-rose-500/5 rounded-xl p-10 md:p-14 border border-rose-500/20 shadow-xl shadow-black/20 text-center">
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-rose-500/10 mb-6">
        <svg className="w-10 h-10 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h1 className="text-3xl font-extrabold text-slate-100 mb-3">Reservation Expired</h1>
      <p className="text-rose-400 text-base mb-8 max-w-md mx-auto">
        The 10-minute window closed and your seats have been released back to the next person in the queue.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        {eventId && (
          <Link
            to={`/event/${eventId}`}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-rose-500 to-rose-600 shadow-lg shadow-rose-500/20 hover:-translate-y-0.5 transition-all duration-200 ease-in-out"
          >
            Try Again
          </Link>
        )}
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-rose-400 bg-[#1e293b] border border-rose-500/30 hover:bg-rose-500/10 transition-all duration-200 ease-in-out"
        >
          Browse Events
        </Link>
      </div>
    </div>
  </div>
);

// ─── Payment Mock ──────────────────────────────────────────────────────────────
const PaymentMock = () => (
  <div className="bg-[#1e293b] rounded-xl p-8 border border-[#334155] shadow-xl shadow-black/20">
    <h2 className="text-xl font-bold text-slate-100 mb-6 border-b border-[#334155] pb-4 flex items-center gap-2">
      <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
      Payment
    </h2>

    {/* Sandbox notice */}
    <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold px-3 py-2 rounded-xl mb-5">
      <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      Sandbox mode — no real charge will be made
    </div>

    {/* Mock card fields */}
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Card Number</label>
        <div className="px-4 py-3 bg-[#0f172a] border border-[#334155] rounded-xl text-sm font-mono text-slate-500 tracking-widest select-none">
          4242 4242 4242 4242
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Expiry</label>
          <div className="px-4 py-3 bg-[#0f172a] border border-[#334155] rounded-xl text-sm font-mono text-slate-500 select-none">
            12 / 27
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">CVC</label>
          <div className="px-4 py-3 bg-[#0f172a] border border-[#334155] rounded-xl text-sm font-mono text-slate-500 select-none">
            •••
          </div>
        </div>
      </div>
    </div>
  </div>
);

// ─── Main page ─────────────────────────────────────────────────────────────────
const Checkout = () => {
  const { reservationId } = useParams();

  const [reservation, setReservation] = useState(null);
  const [ticketData, setTicketData] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState(null);
  const [isExpired, setIsExpired] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // ── 1. Fetch reservation ────────────────────────────────────────────────────
  useEffect(() => {
    api.get(`/tickets/reservation/${reservationId}`)
      .then((res) => {
        if (!res.data.success) {
          setError('Failed to load reservation details.');
          return;
        }
        const data = res.data.data;
        setReservation(data);

        if (data.isExpired || data.status === 'expired') {
          setIsExpired(true);
        } else if (data.status === 'confirmed') {
          // Already confirmed on another device / earlier session
          setIsSuccess(true);
          // reservation object is passed to SuccessScreen as fallback
        } else {
          setTimeLeft(data.timeRemainingSeconds);
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load reservation.'))
      .finally(() => setIsLoading(false));
  }, [reservationId]);

  // ── 2. Countdown ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || isSuccess || isExpired) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) { clearInterval(timer); setIsExpired(true); return 0; }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, isSuccess, isExpired]);

  // ── 3. Confirm ──────────────────────────────────────────────────────────────
  const handleConfirm = async () => {
    setError(null);
    setIsConfirming(true);
    try {
      const res = await api.post('/bookings', { reservationId });
      if (res.data.success) {
        setTicketData(res.data.data);
        setIsSuccess(true);
      }
    } catch (err) {
      if (err.response?.status === 410) {
        setIsExpired(true);
      } else {
        setError(err.response?.data?.message || 'Booking failed. Please try again.');
      }
    } finally {
      setIsConfirming(false);
    }
  };

  // ─── Render: loading ────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 border-4 border-[#334155] rounded-full" />
          <div className="absolute inset-0 border-4 border-emerald-500 rounded-full border-t-transparent animate-spin" />
        </div>
        <p className="text-emerald-400 font-semibold animate-pulse">Securing checkout…</p>
      </div>
    );
  }

  // ─── Render: terminal states ────────────────────────────────────────────────
  if (isSuccess) return <SuccessScreen ticketData={ticketData} reservation={reservation} />;
  if (isExpired) return <ExpiredScreen eventId={reservation?.event?._id ?? reservation?.eventId} />;

  // ─── Render: main checkout ──────────────────────────────────────────────────
  const isTimeLow = timeLeft !== null && timeLeft < 120;

  return (
    <div className="max-w-4xl mx-auto py-10 animate-in fade-in slide-in-from-bottom-4 duration-500">

      {/* Page heading */}
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-100">
          Secure Checkout
        </h1>
        <p className="text-slate-400 font-medium mt-1">
          Complete your booking before the timer runs out.
        </p>
      </div>

      {/* Inline error */}
      {error && <InlineError message={error} onDismiss={() => setError(null)} />}

      {reservation && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

          {/* ── Left: summary + payment ─────────────────────────────────────── */}
          <div className="md:col-span-2 space-y-6">

            {/* Ticket summary card */}
            <div className="bg-[#1e293b] rounded-xl p-8 border border-[#334155] shadow-xl shadow-black/20">
              <h2 className="text-lg font-bold text-slate-100 mb-6 pb-4 border-b border-[#334155]">
                Order Summary
              </h2>

              {/* Event info */}
              <div className="flex items-center gap-5 mb-8">
                <div className="w-16 h-16 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-400 shrink-0">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-100 leading-tight">
                    {reservation.event?.title ?? 'TicketHub Event'}
                  </h3>
                  <p className="text-slate-400 font-medium text-sm mt-0.5">
                    {reservation.seatTier} · {reservation.quantity} seat{reservation.quantity !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              {/* Price breakdown */}
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm font-medium text-slate-400 bg-[#0f172a] px-4 py-3 rounded-xl">
                  <span>Price per seat</span>
                  <span className="font-bold text-slate-200">₹{reservation.pricePerSeat}</span>
                </div>
                <div className="flex justify-between items-center text-sm font-medium text-slate-400 bg-[#0f172a] px-4 py-3 rounded-xl">
                  <span>Quantity</span>
                  <span className="font-bold text-slate-200">× {reservation.quantity}</span>
                </div>
                <div className="flex justify-between items-center text-sm font-medium text-slate-400 bg-[#0f172a] px-4 py-3 rounded-xl">
                  <span>Taxes & Fees</span>
                  <span className="font-bold text-emerald-400">Included</span>
                </div>
                <div className="flex justify-between items-center px-4 py-3 border-t border-[#334155] pt-4 mt-1">
                  <span className="font-bold text-slate-300">Total</span>
                  <span className="font-black text-xl text-slate-100">₹{reservation.totalPrice}</span>
                </div>
              </div>
            </div>

            {/* Payment mock */}
            <PaymentMock />
          </div>

          {/* ── Right: timer + confirm ───────────────────────────────────────── */}
          <div>
            <div className="bg-[#0f172a] rounded-xl p-8 shadow-2xl shadow-black/40 border border-[#334155] sticky top-28">

              {/* Timer */}
              <div className="text-center mb-8 pb-8 border-b border-[#334155]/50">
                <h4 className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-4">
                  Time Remaining
                </h4>

                {/* Circular timer ring */}
                <div className={`relative inline-flex items-center justify-center w-28 h-28 mb-3 rounded-full border-4 transition-colors duration-500 ${
                  isTimeLow ? 'border-rose-500/50' : 'border-emerald-500/30'
                }`}>
                  <div className={`absolute inset-2 rounded-full ${isTimeLow ? 'bg-rose-500/10' : 'bg-emerald-500/10'}`} />
                  <span className={`text-4xl font-black tabular-nums relative transition-colors duration-500 ${
                    isTimeLow ? 'text-rose-400 animate-pulse' : 'text-slate-100'
                  }`}>
                    {timeLeft !== null ? formatTime(timeLeft) : '--:--'}
                  </span>
                </div>

                {isTimeLow && (
                  <p className="text-rose-400 text-xs font-bold uppercase tracking-wider animate-pulse">
                    ⚠ Hurry! Seats expiring soon
                  </p>
                )}
              </div>

              {/* Total price */}
              <div className="flex justify-between items-end mb-7">
                <span className="text-slate-500 text-sm font-medium">Total</span>
                <span className="text-4xl font-black text-slate-100">₹{reservation.totalPrice}</span>
              </div>

              {/* Confirm button */}
              <button
                id="checkout-confirm"
                onClick={handleConfirm}
                disabled={isConfirming || isTimeLow && timeLeft === 0}
                className={`w-full py-4 rounded-xl font-bold text-white shadow-xl transition-all duration-200 ease-in-out ${
                  isConfirming
                    ? 'bg-emerald-600 opacity-80 cursor-wait animate-pulse'
                    : 'bg-gradient-to-r from-emerald-500 to-green-500 hover:shadow-emerald-500/30 hover:-translate-y-1 active:translate-y-0'
                }`}
              >
                {isConfirming ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Confirming…
                  </span>
                ) : (
                  'Confirm & Pay'
                )}
              </button>

              {/* Legal */}
              <p className="text-center text-slate-500 text-xs mt-5 leading-relaxed">
                By confirming you agree to our{' '}
                <span className="underline underline-offset-2 cursor-pointer hover:text-slate-300 transition-colors">
                  Terms of Booking
                </span>
                .
              </p>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};

export default Checkout;
