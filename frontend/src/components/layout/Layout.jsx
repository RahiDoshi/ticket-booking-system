import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

const Layout = () => {
  return (
    <div className="min-h-screen bg-[#0f172a] font-sans text-slate-100 selection:bg-emerald-500/30">
      {/* Decorative Background Blobs */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20rem] -right-[10rem] h-[40rem] w-[40rem] rounded-full bg-gradient-to-tr from-emerald-900/20 via-emerald-800/10 to-transparent blur-[120px]"></div>
        <div className="absolute -top-[10rem] -left-[10rem] h-[30rem] w-[30rem] rounded-full bg-gradient-to-bl from-slate-700/30 via-emerald-900/10 to-transparent blur-[120px]"></div>
        <div className="absolute bottom-0 right-1/4 h-[25rem] w-[25rem] rounded-full bg-gradient-to-t from-emerald-900/15 to-transparent blur-[100px]"></div>
      </div>

      <Navbar />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 fade-in-up">
        <Outlet />
      </main>

    </div>
  );
};

export default Layout;
