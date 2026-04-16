import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../utils/axios';
import { useAuth } from '../context/AuthContext';

const EventDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [event, setEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchEventDetails = async () => {
      try {
        setIsLoading(true);
        const response = await api.get(`/events/${id}`);
        // Backend maps single event payload differently depending on index vs id, assuming { success: true, data: {...} }
        if (response.data.success) {
          setEvent(response.data.data);
        } else {
          setError('Failed to load event details.');
        }
      } catch (err) {
        console.error('API Error:', err);
        setError('Could not connect to the server or event not found.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchEventDetails();
  }, [id]);

  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState(null);
  const { isAuthenticated } = useAuth();

  const handleBookingStart = async () => {
    if (!isAuthenticated) {
      navigate(`/login?returnTo=/event/${id}`);
      return;
    }

    // Direct booking (no queue) — go straight to seat selection
    if (event.queueEnabled === false) {
      navigate(`/seat-selection/${id}`);
      return;
    }

    // Queue-enabled: pre-flight join to decide routing.
    // The backend is idempotent — if the user already has an active entry it
    // returns it unchanged with the correct status and activeReservation.
    // We use that to route the user without any extra API calls.
    setIsJoining(true);
    setJoinError(null);
    try {
      const res = await api.post('/queue/join', { eventId: id });
      if (res.data.success) {
        const { status, activeReservation } = res.data.data ?? {};

        if (status === 'admitted') {
          // Instant admission — skip the queue page entirely
          navigate(`/seat-selection/${id}`);

        } else if (status === 'reserved') {
          // User already has an active seat hold — take them to checkout.
          // The reservationId comes with the join response so we need no
          // second round-trip to GET /queue/status.
          const reservationId = activeReservation?._id ?? activeReservation?.id;
          if (reservationId) {
            navigate(`/checkout/${reservationId}`);
          } else {
            // Reservation ref missing — fall back to queue page which
            // will fetch the status and redirect correctly.
            navigate(`/queue/${id}`);
          }

        } else {
          // status === 'waiting' — show the live queue status page
          navigate(`/queue/${id}`, { state: { preflightData: res.data.data } });
        }
      } else {
        setJoinError(res.data.message || 'Could not join the queue.');
      }
    } catch (err) {
      setJoinError(err.response?.data?.message || 'Could not connect. Please try again.');
    } finally {
      setIsJoining(false);
    }
  };


  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <div className="relative w-16 h-16">
          <div className="absolute top-0 left-0 w-full h-full border-4 border-[#334155] rounded-full"></div>
          <div className="absolute top-0 left-0 w-full h-full border-4 border-emerald-500 rounded-full border-t-transparent animate-spin"></div>
        </div>
        <p className="text-emerald-400 font-semibold tracking-wide animate-pulse">Loading Event Details...</p>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-8 text-center max-w-2xl mx-auto shadow-sm mt-10">
        <h3 className="text-lg font-bold mb-1 text-slate-100">Oops, something went wrong</h3>
        <p className="text-rose-400/80 mb-6">{error || 'Event not found.'}</p>
        <Link to="/">
          <button className="bg-[#1e293b] text-rose-400 border border-rose-500/30 px-6 py-2 rounded-xl font-bold shadow-sm hover:bg-rose-500/10 transition-all duration-200 ease-in-out">
            Return to Events
          </button>
        </Link>
      </div>
    );
  }

  const { title, description, venue, date, availableSeats, totalSeats, seatTiers, isSoldOut } = event;
  const eventDate = new Date(date).toLocaleDateString(undefined, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  return (
    <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700 ease-out">
      
      <Link to="/" className="inline-flex items-center text-sm font-semibold text-slate-400 hover:text-emerald-400 transition-all duration-200 ease-in-out mb-6 group">
        <svg className="w-4 h-4 mr-1 transform group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
        Back to Event List
      </Link>

      {/* Main Centered Card */}
      <div className="bg-[#1e293b] rounded-xl p-8 md:p-12 border border-[#334155] shadow-2xl shadow-black/30 relative overflow-hidden">
        
        {/* Aesthetic Background Gradients */}
        <div className="absolute top-0 right-0 w-[30rem] h-[30rem] bg-gradient-to-bl from-emerald-500/5 to-transparent opacity-60 rounded-full blur-3xl -mr-[10rem] -mt-[10rem] pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-[20rem] h-[20rem] bg-gradient-to-tr from-green-500/5 to-transparent opacity-60 rounded-full blur-3xl -ml-[5rem] -mb-[5rem] pointer-events-none"></div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-12">
          
          {/* Left Column: Info */}
          <div>
            {event.queueEnabled && (
              <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 px-3 py-1.5 rounded-lg text-sm font-bold ring-1 ring-emerald-500/30 mb-6">
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                 Queue System Active
              </div>
            )}
            
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-100 mb-6 leading-tight">
              {title}
            </h1>
            
            <div className="space-y-4 mb-8">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0 text-emerald-400">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                </div>
                <div>
                  <h4 className="text-sm font-bold tracking-wider text-slate-500 uppercase mb-1">Date & Time</h4>
                  <p className="text-lg font-semibold text-slate-200">{eventDate}</p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center shrink-0 text-green-400">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                </div>
                <div>
                  <h4 className="text-sm font-bold tracking-wider text-slate-500 uppercase mb-1">Venue</h4>
                  <p className="text-lg font-semibold text-slate-200">{venue}</p>
                </div>
              </div>
            </div>

            <div className="text-slate-400 leading-relaxed">
              <p>{description || 'Join thousands of attendees for this spectacular event experience.'}</p>
            </div>
          </div>

          {/* Right Column: Ticketing & Action */}
          <div className="flex flex-col">
            <div className="bg-[#0f172a]/60 backdrop-blur-sm border border-[#334155] rounded-xl p-8 shadow-inner flex-grow flex flex-col">
              
              <div className="mb-8 p-6 bg-[#1e293b] rounded-xl shadow-sm border border-[#334155] flex items-center justify-between">
                 <div>
                    <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-1">Status</h4>
                    {isSoldOut ? (
                      <span className="text-rose-400 font-extrabold text-2xl">Sold Out</span>
                    ) : (
                      <span className="text-emerald-400 font-extrabold text-2xl">Available</span>
                    )}
                 </div>
                 <div className="text-right">
                    <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-1">Tickets Left</h4>
                    <span className="text-slate-100 font-black text-2xl">{availableSeats} <span className="text-sm font-medium text-slate-500">/ {totalSeats}</span></span>
                 </div>
              </div>

              {seatTiers && seatTiers.length > 0 && (
                <div className="mb-8 flex-grow">
                  <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4">Ticket Tiers</h4>
                  <div className="space-y-3">
                    {seatTiers.map((tier) => (
                      <div key={tier._id || tier.name} className="flex justify-between items-center p-4 bg-[#1e293b] rounded-xl border border-[#334155] shadow-sm">
                        <div>
                          <span className="block font-bold text-slate-200">{tier.name}</span>
                          <span className="text-xs font-semibold text-slate-500">{tier.available} remaining</span>
                        </div>
                        <div className="font-black text-lg text-emerald-400">₹{tier.price}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-auto pt-6 border-t border-[#334155]">

                {/* Join error banner */}
                {joinError && (
                  <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl px-4 py-3 mb-4 text-sm font-medium">
                    <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {joinError}
                  </div>
                )}

                <button
                  onClick={handleBookingStart}
                  disabled={isSoldOut || isJoining}
                  className={`w-full py-4 rounded-xl font-bold text-lg shadow-xl active:scale-[0.98] transition-all duration-200 ease-in-out ${
                    isSoldOut
                      ? 'bg-[#334155] text-slate-500 cursor-not-allowed shadow-none'
                      : isJoining
                      ? 'bg-emerald-600 text-white cursor-wait animate-pulse shadow-none'
                      : 'bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-emerald-500/20 hover:shadow-emerald-500/40 hover:-translate-y-1'
                  }`}
                >
                  {isSoldOut
                    ? 'Event Unavailable'
                    : isJoining
                    ? 'Checking availability…'
                    : event.queueEnabled !== false
                    ? 'Join the Queue'
                    : 'Book Now'}
                </button>
                {!isSoldOut && (
                  <p className="text-center text-xs text-slate-500 font-medium mt-4 flex items-center justify-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                    Tickets are reserved continuously in real-time
                  </p>
                )}
              </div>
              
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
};

export default EventDetail;
