// Renders the interactive seat map
// Deterministically builds the grid and polls for concurrent real-time updates

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/axios';

const COLS_PER_ROW = 10;
const ALPHABET = ["A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P","Q","R","S","T","U","V","W","X","Y","Z"];

// Helper to generate non-duplicating row labels (A, B... Z, AA, AB...)
function getRowLabel(index) {
  if (index < 26) return ALPHABET[index];
  const first = ALPHABET[Math.floor(index / 26) - 1];
  const second = ALPHABET[index % 26];
  return `${first}${second}`;
}

// Converts a backend seat tier into a deterministic 2D grid based on total/available counts
function buildTierGrid(tier, globalRowOffset) {
  const bookedCount = tier.total - tier.available;
  const totalRows = Math.ceil(tier.total / COLS_PER_ROW);
  const rows = [];
  let seatIndex = 0;

  for (let r = 0; r < totalRows; r++) {
    const rowLabel = getRowLabel(globalRowOffset + r);
    const seats = [];

    for (let c = 0; c < COLS_PER_ROW; c++) {
      if (seatIndex >= tier.total) break;

      seats.push({
        id: `${rowLabel}${c + 1}`,
        tier: tier.name,
        price: tier.price,
        isBooked: seatIndex < bookedCount,
      });

      seatIndex++;
    }

    rows.push({ rowLabel, seats });
  }

  return { name: tier.name, price: tier.price, rows };
}

const SeatSelection = () => {
  const { id: eventId } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reserveError, setReserveError] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [isReserving, setIsReserving] = useState(false);

  // Fetch event initially
  useEffect(() => {
    setIsLoading(true);
    api.get(`/events/${eventId}`)
      .then((res) => {
        if (res.data.success) {
          setEvent(res.data.data);
        } else {
          setError('Failed to load seat map.');
        }
      })
      .catch(() => setError('Could not reach the server. Please try again.'))
      .finally(() => setIsLoading(false));
  }, [eventId]);

  // Auto-refresh seat data every 5s so concurrent users see updates
  useEffect(() => {
    if (!event) return;

    const interval = setInterval(() => {
      api.get(`/events/${eventId}`)
        .then((res) => {
          if (res.data.success) {
            setEvent(res.data.data);
            setSelectedSeats((prev) => {
              const tier = res.data.data.seatTiers?.find((t) => t.name === prev[0]?.tier);
              if (!tier) return prev;
              const bookedCount = tier.total - tier.available;
              return prev.filter((s) => {
                const seatNum = parseInt(s.id.replace(/[A-Z]+/, ''), 10);
                const rowLabel = s.id.replace(/[0-9]+/, '');
                let globalRowOffset = 0;
                for (const t of res.data.data.seatTiers) {
                  if (t.name === tier.name) break;
                  globalRowOffset += Math.ceil(t.total / COLS_PER_ROW);
                }
                const rowIndex = ALPHABET.indexOf(rowLabel) - globalRowOffset;
                const seatIndex = rowIndex * COLS_PER_ROW + (seatNum - 1);
                return seatIndex >= bookedCount;
              });
            });
          }
        })
        .catch(() => {});
    }, 5000);

    return () => clearInterval(interval);
  }, [event?.seatTiers, eventId]);

  // Build grid with sorted tiers
  const gridLayout = useMemo(() => {
    if (!event?.seatTiers) return [];

    let rowOffset = 0;
    const orderedTiers = [];
    const pushTier = (targetName) => {
      for (let i = 0; i < event.seatTiers.length; i++) {
        if (event.seatTiers[i].name === targetName) {
          orderedTiers.push(event.seatTiers[i]);
          return;
        }
      }
    };

    pushTier("Early Bird");
    pushTier("Standard");
    pushTier("VIP");
    pushTier("General Admission");
    pushTier("Orchestra");
    pushTier("Mezzanine");

    for (let i = 0; i < event.seatTiers.length; i++) {
      let isAlreadyAdded = false;
      for (let j = 0; j < orderedTiers.length; j++) {
         if (orderedTiers[j].name === event.seatTiers[i].name) {
           isAlreadyAdded = true;
           break;
         }
      }
      if (!isAlreadyAdded) orderedTiers.push(event.seatTiers[i]);
    }

    return orderedTiers.map((tier) => {
      const grid = buildTierGrid(tier, rowOffset);
      rowOffset += Math.ceil(tier.total / COLS_PER_ROW);
      return grid;
    });
  }, [event]);

  // Seat click handler
  const toggleSeat = (seat) => {
    if (seat.isBooked) return;

    setReserveError(null);

    setSelectedSeats((prev) => {
      const alreadySelected = prev.some((s) => s.id === seat.id);

      // Enforce single-tier rule
      if (!alreadySelected && prev.length > 0 && prev[0].tier !== seat.tier) {
        setReserveError('You can only select seats from one pricing tier per booking.');
        return prev;
      }

      return alreadySelected
        ? prev.filter((s) => s.id !== seat.id)
        : [...prev, seat];
    });
  };

  // Reserve seats
  const handleReserve = async () => {
    if (selectedSeats.length === 0) return;
    setReserveError(null);
    setIsReserving(true);

    try {
      const res = await api.post('/reserve', {
        eventId,
        seatTier: selectedSeats[0].tier,
        quantity: selectedSeats.length,
      });

      if (res.data.success) {
        navigate(`/checkout/${res.data.data.reservationId}`);
      }
    } catch (err) {
      setReserveError(
        err.response?.data?.message || 'Failed to reserve seats — they may have just sold out.'
      );
    } finally {
      setIsReserving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 border-4 border-[#334155] rounded-full" />
          <div className="absolute inset-0 border-4 border-emerald-500 rounded-full border-t-transparent animate-spin" />
        </div>
        <p className="text-emerald-400 font-semibold animate-pulse">Loading Seat Map…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-8 text-center max-w-lg mx-auto mt-16">
        <h3 className="text-lg font-bold mb-1 text-slate-100">Unable to load seats</h3>
        <p className="text-rose-400/80">{error}</p>
      </div>
    );
  }

  const totalPrice = selectedSeats.reduce((sum, s) => sum + s.price, 0);
  const selectedTierName = selectedSeats[0]?.tier ?? null;

  return (
    <div className="max-w-6xl mx-auto py-10 animate-in fade-in zoom-in-95 duration-500">
      <div className="flex flex-col lg:flex-row gap-10">
        <div className="flex-grow bg-[#0f172a] rounded-xl p-8 md:p-12 shadow-2xl shadow-black/40 border border-[#334155] overflow-hidden relative">
          <div className="text-center mb-14">
            <div className="w-3/4 h-2 bg-gradient-to-r from-emerald-500 via-green-400 to-emerald-500 rounded-full blur-[1px] mx-auto opacity-80 mb-2" />
            <p className="text-slate-500 text-xs font-bold tracking-[0.5em] uppercase">STAGE</p>
          </div>

          <div className="space-y-10 relative z-10 overflow-x-auto pb-4">
            {gridLayout.map((tier) => (
              <div key={tier.name} className="bg-[#1e293b]/60 p-6 rounded-xl border border-[#334155]/50">
                <div className="flex justify-between items-center mb-6">
                  <span className="text-slate-300 font-bold text-xs uppercase tracking-widest">
                    {tier.name} Section
                  </span>
                  <span className="text-slate-500 text-xs font-semibold">₹{tier.price} / seat</span>
                </div>

                <div className="space-y-2.5">
                  {tier.rows.map((row) => (
                    <div key={row.rowLabel} className="flex items-center justify-center gap-2">
                      <span className="w-5 text-center text-slate-500 text-xs font-bold shrink-0">
                        {row.rowLabel}
                      </span>

                      <div className="flex gap-1.5 flex-wrap justify-center">
                        {row.seats.map((seat) => {
                          const isSelected = selectedSeats.some((s) => s.id === seat.id);
                          let seatClass =
                            'bg-emerald-500/70 hover:bg-emerald-400 ' +
                            'shadow-[0_0_12px_rgba(16,185,129,0.2)] cursor-pointer';

                          if (seat.isBooked) {
                            seatClass = 'bg-slate-700/60 opacity-40 cursor-not-allowed';
                          } else if (isSelected) {
                            seatClass =
                              'bg-green-400 hover:bg-green-300 ' +
                              'shadow-[0_0_18px_rgba(74,222,128,0.5)] ' +
                              'ring-2 ring-white/50 -translate-y-1 cursor-pointer';
                          }

                          return (
                            <button
                              key={seat.id}
                              type="button"
                              disabled={seat.isBooked}
                              onClick={() => toggleSeat(seat)}
                              title={
                                seat.isBooked
                                  ? `${seat.id} — Booked`
                                  : isSelected
                                  ? `${seat.id} — Click to deselect`
                                  : `${seat.id} — ₹${seat.price}`
                              }
                              aria-label={seat.isBooked ? `Seat ${seat.id} booked` : `Seat ${seat.id}`}
                              aria-pressed={isSelected}
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-t-lg flex items-end justify-center transition-all duration-200 ease-in-out ${seatClass}`}
                            >
                              <div className="w-full h-[30%] rounded-b bg-black/30" />
                            </button>
                          );
                        })}
                      </div>

                      <span className="w-5 text-center text-slate-500 text-xs font-bold shrink-0">
                        {row.rowLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="absolute top-0 right-0 w-[30rem] h-[30rem] bg-emerald-500/5 rounded-full blur-[80px] pointer-events-none -mr-[15rem] mt-10" />
        </div>

        <div className="w-full lg:w-80 shrink-0">
          <div className="bg-[#1e293b] rounded-xl p-8 border border-[#334155] shadow-xl shadow-black/20 sticky top-28 space-y-6">
            <h2 className="text-xl font-extrabold text-slate-100 border-b border-[#334155] pb-4">
              Your Selection
            </h2>

            <div className="flex justify-between text-xs font-semibold text-slate-400 pb-4 border-b border-[#334155]">
              <div className="flex items-center gap-1.5">
                <div className="w-3.5 h-3.5 bg-emerald-500/70 rounded shrink-0" />
                Available
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3.5 h-3.5 bg-green-400 rounded shrink-0" />
                Selected
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3.5 h-3.5 bg-slate-600 rounded shrink-0" />
                Booked
              </div>
            </div>

            {reserveError && (
              <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-3 text-sm font-medium">
                <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {reserveError}
              </div>
            )}

            <div className="min-h-[80px]">
              {selectedSeats.length === 0 ? (
                <p className="text-slate-500 text-sm italic text-center py-4">
                  Click a green seat to select it.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-3">
                    {selectedTierName} — {selectedSeats.length} seat{selectedSeats.length > 1 ? 's' : ''}
                  </p>
                  {selectedSeats.map((seat) => (
                    <div
                      key={seat.id}
                      className="flex justify-between items-center bg-[#0f172a] border border-[#334155] rounded-xl px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center justify-center">
                          {seat.id}
                        </div>
                        <span className="text-xs text-slate-400 font-medium">{seat.tier}</span>
                      </div>
                      <span className="font-bold text-emerald-400 text-sm">₹{seat.price}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-between items-end pt-4 border-t border-[#334155]">
              <span className="text-sm font-bold text-slate-400 uppercase tracking-wider">Total</span>
              <span className="text-3xl font-black text-slate-100">₹{totalPrice}</span>
            </div>

            <button
              id="reserve-btn"
              onClick={handleReserve}
              disabled={selectedSeats.length === 0 || isReserving}
              className={`w-full py-4 rounded-xl font-bold shadow-lg transition-all duration-200 ease-in-out ${
                selectedSeats.length === 0
                  ? 'bg-[#334155] text-slate-500 shadow-none cursor-not-allowed'
                  : isReserving
                  ? 'bg-emerald-600 text-white cursor-wait animate-pulse'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-emerald-500/20 hover:-translate-y-1'
              }`}
            >
              {isReserving
                ? 'Reserving…'
                : selectedSeats.length === 0
                ? 'Select seats to continue'
                : `Reserve ${selectedSeats.length} seat${selectedSeats.length > 1 ? 's' : ''}`}
            </button>

            <p className="text-center text-xs text-slate-500 font-medium">
              Seats are held for 10 minutes upon reservation.
            </p>

          </div>
        </div>

      </div>
    </div>
  );
};

export default SeatSelection;
