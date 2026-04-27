import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ReportIncident from './pages/ReportIncident';
import Dashboard from './pages/Dashboard';
import Confirmation from './pages/Confirmation';
import IncidentDetail from './pages/IncidentDetail';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/"             element={<ReportIncident />} />
        <Route path="/confirmation" element={<Confirmation />} />
        <Route path="/dashboard"    element={<Dashboard />} />
        <Route path="/incident/:id" element={<IncidentDetail />} />
        <Route path="*"             element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
