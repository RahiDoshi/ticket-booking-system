import React, { useState, useEffect } from 'react';
import api from '../utils/axios';
import EventCard from '../components/events/EventCard';

const EventList = () => {
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 500);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        setIsLoading(true);
        const url = debouncedQuery ? `/events?search=${encodeURIComponent(debouncedQuery)}` : '/events';
        // Uses the proxy in vite.config.js to silently route to http://localhost:5000/api/events
        const response = await api.get(url);
        
        // Backend returns { success: true, count, data: [...] }
        if (response.data.success) {
          setEvents(response.data.data);
        } else {
          setError('Failed to fetch events.');
        }
      } catch (err) {
        console.error('API Error:', err);
        setError('Could not connect to the backend server. Make sure it is running.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchEvents();
  }, [debouncedQuery]);

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700 ease-out">
      
      {/* Header section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div className="relative">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-br from-slate-100 via-emerald-200 to-green-300 pb-2">
            Upcoming Events
          </h1>
          <p className="mt-3 text-lg text-slate-400 max-w-2xl font-medium">
            Browse and join the queue for the hottest upcoming shows, concerts, and tech conferences.
          </p>
        </div>
        <div className="flex bg-[#1e293b] rounded-xl shadow-lg shadow-black/20 border border-[#334155] p-1.5 focus-within:ring-2 focus-within:ring-emerald-500/50 focus-within:border-emerald-500/50 transition-all duration-200 ease-in-out">
          <input 
            type="text" 
            placeholder="Search events..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-4 py-2 bg-transparent outline-none text-slate-200 placeholder-slate-500 w-full md:w-64" 
          />
          <button className="bg-emerald-500/10 p-2.5 rounded-lg text-emerald-400 hover:bg-emerald-500/20 transition-colors duration-200 ease-in-out">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
          </button>
        </div>
      </div>

      {/* States (Loading, Error, Empty, Data) */}
      <div className="min-h-[400px]">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 space-y-4">
            <div className="relative w-16 h-16">
              <div className="absolute top-0 left-0 w-full h-full border-4 border-[#334155] rounded-full"></div>
              <div className="absolute top-0 left-0 w-full h-full border-4 border-emerald-500 rounded-full border-t-transparent animate-spin"></div>
            </div>
            <p className="text-emerald-400 font-semibold tracking-wide animate-pulse">Loading amazing events...</p>
          </div>
        ) : error ? (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-8 text-center max-w-2xl mx-auto">
            <svg className="w-12 h-12 mx-auto mb-4 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
            <h3 className="text-lg font-bold mb-1 text-slate-100">Oops, something went wrong</h3>
            <p className="text-rose-400/80">{error}</p>
          </div>
        ) : events.length === 0 ? (
          <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-12 text-center max-w-2xl mx-auto shadow-xl shadow-black/20">
            <div className="w-24 h-24 bg-[#334155] rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
            </div>
            <h3 className="text-2xl font-bold text-slate-100 mb-2">No events scheduled</h3>
            <p className="text-slate-400 mb-8">We currently don't have any upcoming events matching your criteria. Check back later!</p>
            <button onClick={() => window.location.reload()} className="bg-emerald-500 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 hover:-translate-y-0.5 transition-all duration-200 ease-in-out">
              Refresh Page
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 xl:gap-10">
            {events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default EventList;
