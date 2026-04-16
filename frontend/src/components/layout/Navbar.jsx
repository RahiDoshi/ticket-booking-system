import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();       // removes token from localStorage via AuthContext
    navigate('/');  // redirect to home
  };

  // Two-letter initials for the avatar dot
  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : '?';

  return (
    <nav className="sticky top-0 z-50 w-full backdrop-blur-xl bg-[#0f172a]/80 border-b border-[#334155]/50 shadow-lg shadow-black/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">

          {/* ── Logo ── */}
          <Link
            to="/"
            className="flex items-center gap-2 group active:scale-95 transition-transform duration-200"
          >
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 shadow-lg shadow-emerald-500/20 group-hover:shadow-emerald-500/40 transition-shadow duration-300">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z"
                />
              </svg>
            </div>
            <span className="font-extrabold text-2xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-green-300 pb-1">
              TicketHub
            </span>
          </Link>

          {/* ── Right section ── */}
          <div className="flex items-center gap-4">

            {/* Events link */}
            <Link
              to="/"
              className="hidden md:block text-slate-400 font-medium hover:text-emerald-400 transition-all duration-200 ease-in-out relative group"
            >
              Events
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-emerald-500 to-green-400 transition-all duration-300 group-hover:w-full rounded-full" />
            </Link>

            {/* My Tickets link — only when logged in */}
            {isAuthenticated && (
              <Link
                id="navbar-my-tickets"
                to="/my-tickets"
                className="hidden md:block text-slate-400 font-medium hover:text-emerald-400 transition-all duration-200 ease-in-out relative group"
              >
                My Tickets
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-emerald-500 to-green-400 transition-all duration-300 group-hover:w-full rounded-full" />
              </Link>
            )}

            {isAuthenticated ? (
              /* ─────────────────────────────────────────────────────────────────
                 LOGGED IN — email pill + Logout button
                 ───────────────────────────────────────────────────────────────── */
              <div className="flex items-center gap-3">

                {/* Email pill (hidden on xs screens) */}
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1e293b] border border-[#334155]">
                  {/* Avatar dot */}
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center text-white font-bold shrink-0" style={{ fontSize: '9px' }}>
                    {initials}
                  </div>
                  <span
                    id="navbar-user-email"
                    className="text-sm font-semibold text-emerald-400 max-w-[200px] truncate"
                    title={user?.email}
                  >
                    {user?.email}
                  </span>
                </div>

                {/* Logout button */}
                <button
                  id="navbar-logout"
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-rose-400 bg-[#1e293b] border border-rose-500/30 hover:bg-rose-500/10 hover:border-rose-500/50 active:scale-95 transition-all duration-200 ease-in-out"
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                    />
                  </svg>
                  Logout
                </button>
              </div>
            ) : (
              /* ─────────────────────────────────────────────────────────────────
                 LOGGED OUT — Login link + Register button
                 ───────────────────────────────────────────────────────────────── */
              <div className="flex items-center gap-2">
                <Link
                  id="navbar-login"
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-emerald-400 hover:bg-[#1e293b] transition-all duration-200 ease-in-out"
                >
                  Login
                </Link>
                <Link
                  id="navbar-register"
                  to="/register"
                  className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 shadow-md shadow-emerald-500/20 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 ease-in-out"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

        </div>
      </div>
    </nav>
  );
};

export default Navbar;
