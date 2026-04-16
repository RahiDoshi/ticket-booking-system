import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../utils/axios';
import { useAuth } from '../context/AuthContext';

/**
 * REAL-TIME STRATEGY: SSE + HTTP POLLING FALLBACK
 * ────────────────────────────────────────────────────────────────────────────
 *
 * Primary: Server-Sent Events (SSE)
 *   - Browser auto-reconnects on network drops (no code needed from us)
 *   - Heartbeat every 25s keeps proxies alive
 *   - Personalized queue updates pushed per-user
 *
 * Fallback: HTTP Polling (GET /api/queue/status/:eventId)
 *   - Activates 8 seconds after SSE enters RECONNECTING state
 *   - Why 8s? Gives SSE a full reconnect window before we start hammering the server
 *   - Polls every 4 seconds
 *   - Automatically stopped when SSE recovers or user is routed away
 *   - Reads the same fields as SSE userState: position, status, aheadInQueue, reservation
 *
 * Result: queue updates are NEVER interrupted, even with complete SSE failure.
 *
 * RECONNECT FLOW
 * ────────────────────────────────────────────────────────────────────────────
 *  SSE drop detected (onerror, readyState = CONNECTING)
 *       ↓
 *  UI: "Reconnecting…"
 *       ↓  (8 second grace period)
 *  polling fallback starts (4s interval)
 *       ↓
 *   SSE event arrives?  ─── YES → stopPolling(), set status LIVE
 *       │
 *       NO → poll tick: update UI, call routeByStatus()
 * ────────────────────────────────────────────────────────────────────────────
 */

const SSE_STATUS = {
  CONNECTING:   'connecting',
  LIVE:         'live',
  RECONNECTING: 'reconnecting',
  POLLING:      'polling',   // SSE down, HTTP fallback active
};

// How long to wait in RECONNECTING before starting the HTTP polling fallback
const POLLING_GRACE_MS  = 8000;
// Interval between HTTP poll requests
const POLLING_INTERVAL_MS = 4000;

const QueueStatus = () => {
  const { id: eventId } = useParams();
  const navigate        = useNavigate();
  const { token }       = useAuth();

  const location        = useLocation();

  const [queueState, setQueueState] = useState(() => {
    if (location.state?.preflightData) {
      const { position, status, aheadInQueue } = location.state.preflightData;
      return { position, status, aheadInQueue: aheadInQueue ?? -1 };
    }
    return null;
  });
  const [isLoading, setIsLoading]   = useState(!location.state?.preflightData);
  const [error, setError]           = useState(null);
  const [sseStatus, setSseStatus]   = useState(SSE_STATUS.CONNECTING);

  // Refs — survive re-renders without triggering them
  const esRef           = useRef(null);  // live EventSource
  const redirectingRef  = useRef(false); // true once navigate() has been called
  const pollTimerRef    = useRef(null);  // setInterval ID for HTTP fallback
  const pollGraceRef    = useRef(null);  // setTimeout ID for the 8s grace period

  // ── Stop HTTP polling ─────────────────────────────────────────────────────
  const stopPolling = useCallback(() => {
    if (pollGraceRef.current) {
      clearTimeout(pollGraceRef.current);
      pollGraceRef.current = null;
    }
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  // ── Close SSE connection ──────────────────────────────────────────────────
  const closeSSE = useCallback(() => {
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
  }, []);

  // ── Central routing helper ────────────────────────────────────────────────
  // Single source of truth for all navigation decisions.
  // Called from: join REST response, SSE handlePayload, poll tick.
  //
  //   waiting  → stay (return false)
  //   admitted → /seat-selection/:eventId
  //   reserved → /checkout/:reservationId
  const routeByStatus = useCallback((status, reservationId) => {
    if (redirectingRef.current) return true;

    if (status === 'admitted') {
      redirectingRef.current = true;
      stopPolling();
      closeSSE();
      navigate(`/seat-selection/${eventId}`);
      return true;
    }

    if (status === 'reserved') {
      if (!reservationId) {
        setError('Your reservation is active but we lost the reservation ID. Please reload.');
        return true;
      }
      redirectingRef.current = true;
      stopPolling();
      closeSSE();
      navigate(`/checkout/${reservationId}`);
      return true;
    }

    return false;
  }, [eventId, navigate, closeSSE, stopPolling]);

  // ── Start HTTP polling fallback ───────────────────────────────────────────
  // Begins polling GET /api/queue/status/:eventId every POLLING_INTERVAL_MS.
  // Each tick updates UI state and calls routeByStatus to handle admission.
  const startPolling = useCallback(() => {
    // Don't start a second interval if one is already running
    if (pollTimerRef.current) return;

    setSseStatus(SSE_STATUS.POLLING);

    const tick = async () => {
      if (redirectingRef.current) {
        stopPolling();
        return;
      }
      try {
        const res = await api.get(`/queue/status/${eventId}`);
        if (res.data.success && res.data.data) {
          const { position, status, aheadInQueue, reservation } = res.data.data;
          setQueueState({ position, status, aheadInQueue });
          const reservationId = reservation?._id ?? reservation?.id;
          routeByStatus(status, reservationId);
        }
      } catch {
        // Silently swallow poll errors — SSE may still recover
        // If every poll fails repeatedly, the user will just see "Reconnecting…"
      }
    };

    tick(); // fire immediately so there's no dead gap before the first interval tick
    pollTimerRef.current = setInterval(tick, POLLING_INTERVAL_MS);
  }, [eventId, routeByStatus, stopPolling]);

  // ── Open SSE stream ───────────────────────────────────────────────────────
  const openSSE = useCallback((tok) => {
    closeSSE();

    setSseStatus(SSE_STATUS.CONNECTING);
    const es = new EventSource(`/api/queue/stream/${eventId}?token=${tok}`);
    esRef.current = es;

    const handlePayload = (event) => {
      let data;
      try { data = JSON.parse(event.data); } catch { return; }

      if (data.type === 'heartbeat') return;

      // SSE is alive — cancel grace timer and stop any active poll
      stopPolling();
      setSseStatus(SSE_STATUS.LIVE);

      if (data.userState) {
        const { position, status, aheadInQueue, reservation } = data.userState;
        setQueueState({ position, status, aheadInQueue });
        const reservationId = reservation?._id ?? reservation?.id;
        routeByStatus(status, reservationId);
      }

      if (data.type === 'queue_ended') {
        stopPolling();
        closeSSE();
        setError('Your queue session has ended or expired.');
      }
    };

    ['connected', 'queue_update', 'admitted', 'reserved', 'queue_ended'].forEach((name) => {
      es.addEventListener(name, handlePayload);
    });

    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED) {
        // Server hard-rejected the reconnect — polling won't help either
        stopPolling();
        closeSSE();
        setError('Could not reconnect to the queue stream. Please reload the page.');
        return;
      }

      // readyState === CONNECTING: browser is already retrying.
      // Wait POLLING_GRACE_MS before promoting to HTTP polling fallback,
      // so brief network blips don't trigger unnecessary API calls.
      setSseStatus(SSE_STATUS.RECONNECTING);

      if (!pollGraceRef.current && !pollTimerRef.current) {
        pollGraceRef.current = setTimeout(() => {
          pollGraceRef.current = null;
          // Only start polling if SSE hasn't recovered in the grace window
          if (!redirectingRef.current && esRef.current?.readyState !== EventSource.OPEN) {
            startPolling();
          }
        }, POLLING_GRACE_MS);
      }
    };
  }, [eventId, closeSSE, stopPolling, startPolling, routeByStatus]);

  // ── Main effect: join → route or open SSE ────────────────────────────────
  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    const init = async () => {
      try {
        if (location.state?.preflightData) {
          openSSE(token);
          return;
        }

        setIsLoading(true);
        const joinRes = await api.post('/queue/join', { eventId });

        if (cancelled) return;

        if (!joinRes.data.success) {
          setError(joinRes.data.message || 'Failed to join the queue.');
          return;
        }

        const entryData = joinRes.data.data;

        if (entryData.status === 'admitted') {
          navigate(`/seat-selection/${eventId}`);
          return;
        }

        if (entryData.status === 'reserved') {
          try {
            const statusRes = await api.get(`/queue/status/${eventId}`);
            const reservationId = statusRes.data?.data?.reservation?._id
                               ?? statusRes.data?.data?.reservation?.id;
            if (reservationId) {
              navigate(`/checkout/${reservationId}`);
              return;
            }
          } catch { /* fall through to SSE */ }
        }

        setQueueState({
          position:     entryData.position,
          status:       entryData.status,
          aheadInQueue: entryData.aheadInQueue ?? -1,
        });

        openSSE(token);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'A network error occurred. Please try again.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    init();

    return () => {
      cancelled = true;
      stopPolling();
      closeSSE();
    };
  }, [eventId, token, openSSE, closeSSE, stopPolling, navigate]);

  // ── Leave queue ───────────────────────────────────────────────────────────
  const handleLeaveQueue = async () => {
    try {
      stopPolling();
      closeSSE();
      await api.post('/queue/leave', { eventId });
      navigate(`/event/${eventId}`);
    } catch {
      navigate('/');
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 border-4 border-[#334155] rounded-full" />
          <div className="absolute inset-0 border-4 border-emerald-500 rounded-full border-t-transparent animate-spin" />
        </div>
        <p className="text-xl text-emerald-400 font-bold tracking-wide animate-pulse mt-4">
          Reserving Your Spot…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-8 text-center max-w-lg mx-auto shadow-sm mt-16">
        <h3 className="text-lg font-bold mb-1 text-slate-100">Queue Error</h3>
        <p className="text-rose-400/80 mb-6">{error}</p>
        <Link to={`/event/${eventId}`}>
          <button className="bg-[#1e293b] text-rose-400 border border-rose-500/30 px-6 py-2 rounded-xl font-bold hover:bg-rose-500/10 transition-all duration-200 ease-in-out">
            Go Back
          </button>
        </Link>
      </div>
    );
  }

  const isAdmitted = queueState?.status === 'admitted' || queueState?.status === 'reserved';

  // ── Connection status banner config ───────────────────────────────────────
  const bannerConfig = {
    [SSE_STATUS.CONNECTING]:   { text: 'Connecting to live queue…',        dot: 'bg-emerald-400',  bg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'  },
    [SSE_STATUS.RECONNECTING]: { text: 'Reconnecting…',                    dot: 'bg-amber-400',   bg: 'bg-amber-500/10 border-amber-500/30 text-amber-400'      },
    [SSE_STATUS.POLLING]:      { text: 'Live updates interrupted — polling for updates…', dot: 'bg-orange-400', bg: 'bg-orange-500/10 border-orange-500/30 text-orange-400' },
  };
  const banner = bannerConfig[sseStatus]; // undefined when LIVE → no banner shown

  return (
    <div className="max-w-3xl mx-auto mt-10 animate-in fade-in zoom-in-95 duration-700 ease-out">

      {/* ── Connection status banner ─────────────────────────────────────── */}
      {banner && (
        <div className={`flex items-center justify-center gap-2 text-sm font-semibold rounded-xl px-5 py-2.5 mb-4 border transition-all duration-200 ease-in-out ${banner.bg}`}>
          <span className={`w-2 h-2 rounded-full shrink-0 animate-pulse ${banner.dot}`} />
          {banner.text}
        </div>
      )}

      {/* ── Main queue card ───────────────────────────────────────────────── */}
      <div
        className={`rounded-xl p-8 sm:p-14 border shadow-2xl transition-all duration-1000 relative overflow-hidden text-center ${
          isAdmitted
            ? 'bg-emerald-500/5 border-emerald-500/30 shadow-emerald-500/10'
            : 'bg-[#1e293b] border-[#334155] shadow-black/30'
        }`}
      >
        <div className="absolute top-0 right-0 w-[40rem] h-[40rem] bg-gradient-to-b from-emerald-500/5 to-transparent rounded-full blur-3xl -mr-[20rem] -mt-[20rem] animate-pulse pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[30rem] h-[30rem] bg-gradient-to-tr from-green-500/5 to-transparent rounded-full blur-3xl -ml-[15rem] -mb-[15rem] pointer-events-none" />

        <div className="relative z-10 transition-all duration-500">

          {isAdmitted ? (
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-br from-emerald-500 to-green-600 mb-8 border-4 border-emerald-400/20 shadow-xl shadow-emerald-500/20 animate-bounce">
              <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
              </svg>
            </div>
          ) : (
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-[#334155]/50 mb-8 border-4 border-[#334155]">
              <div className="w-10 h-10 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" />
            </div>
          )}

          <h2 className={`text-sm font-bold tracking-widest uppercase mb-3 ${isAdmitted ? 'text-emerald-400' : 'text-emerald-500'}`}>
            {isAdmitted ? 'Queue Complete' : 'Your Queue Status'}
          </h2>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-100 mb-6 transition-all duration-300">
            {isAdmitted ? "It's your turn!" : 'Waiting in Line'}
          </h1>

          {/* Live SSE badge — only show when truly live */}
          {sseStatus === SSE_STATUS.LIVE && !isAdmitted && (
            <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold px-3 py-1.5 rounded-full mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live updates active
            </div>
          )}

          {/* Polling badge — shown when HTTP fallback is running */}
          {sseStatus === SSE_STATUS.POLLING && !isAdmitted && (
            <div className="inline-flex items-center gap-1.5 bg-orange-500/10 border border-orange-500/30 text-orange-400 text-xs font-bold px-3 py-1.5 rounded-full mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-ping" />
              Polling for updates every 4s
            </div>
          )}

          {/* Position / ahead count */}
          {!isAdmitted && queueState && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-10 flex-wrap">
              <div className="bg-[#0f172a] border border-[#334155] rounded-xl p-6 w-full sm:w-48 shadow-inner hover:scale-105 transition-transform duration-300">
                <div className="text-sm text-slate-400 font-medium mb-1">Your Position</div>
                <div className="text-5xl font-black text-emerald-400">{queueState.position}</div>
              </div>
              {queueState.aheadInQueue >= 0 && (
                <div className="bg-[#0f172a] border border-[#334155] rounded-xl p-6 w-full sm:w-48 shadow-inner hover:scale-105 transition-transform duration-300">
                  <div className="text-sm text-slate-400 font-medium mb-1">Ahead of You</div>
                  <div className="text-5xl font-black text-slate-100">{queueState.aheadInQueue}</div>
                </div>
              )}
            </div>
          )}

          <p className="text-slate-400 max-w-md mx-auto mb-10 text-lg">
            {isAdmitted
              ? 'Redirecting you to the seating map to secure your tickets immediately…'
              : 'Keep this page open. You will be redirected automatically when it is your turn.'}
          </p>

          {!isAdmitted && (
            <button
              onClick={handleLeaveQueue}
              className="px-6 py-2.5 rounded-xl font-bold bg-[#1e293b] text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 border border-rose-500/30 shadow-sm transition-all duration-200 ease-in-out active:scale-95"
            >
              Leave Queue
            </button>
          )}

        </div>
      </div>
    </div>
  );
};

export default QueueStatus;
