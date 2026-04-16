// Main application component
// Configures routing and protects authenticated routes

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import Layout from './components/layout/Layout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import EventList from './pages/EventList';
import EventDetail from './pages/EventDetail';
import QueueStatus from './pages/QueueStatus';
import SeatSelection from './pages/SeatSelection';
import Checkout from './pages/Checkout';
import Login from './pages/Login';
import Register from './pages/Register';
import MyTickets from './pages/MyTickets';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/" element={<Layout />}>
          <Route index element={<EventList />} />
          <Route path="event/:id" element={<EventDetail />} />

          <Route path="queue/:id" element={
            <ProtectedRoute><QueueStatus /></ProtectedRoute>
          } />
          <Route path="seat-selection/:id" element={
            <ProtectedRoute><SeatSelection /></ProtectedRoute>
          } />
          <Route path="checkout/:reservationId" element={
            <ProtectedRoute><Checkout /></ProtectedRoute>
          } />
          <Route path="my-tickets" element={
            <ProtectedRoute><MyTickets /></ProtectedRoute>
          } />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
