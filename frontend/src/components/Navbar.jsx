import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, LayoutDashboard, Radio, Plus } from 'lucide-react';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [live, setLive] = useState(true);

  // Pulse the live indicator
  useEffect(() => {
    const interval = setInterval(() => setLive((l) => !l), 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <nav className="bg-gray-900 text-white px-4 py-3 flex items-center justify-between shadow-lg">
      {/* Brand */}
      <button
        onClick={() => navigate('/')}
        className="flex items-center gap-2 font-bold text-xl hover:text-red-400 transition-colors"
      >
        <AlertCircle className="w-7 h-7 text-red-500" />
        <span>ResQ<span className="text-red-400">AI</span></span>
      </button>

      {/* Nav Links */}
      <div className="flex items-center gap-2">
        <NavButton
          icon={Plus}
          label="Report"
          active={location.pathname === '/'}
          onClick={() => navigate('/')}
        />
        <NavButton
          icon={LayoutDashboard}
          label="Dashboard"
          active={location.pathname === '/dashboard'}
          onClick={() => navigate('/dashboard')}
        />
      </div>

      {/* Live Status */}
      <div className="flex items-center gap-2 text-sm">
        <Radio className={`w-4 h-4 ${live ? 'text-green-400' : 'text-green-600'} transition-colors`} />
        <span className="text-green-400 font-medium">LIVE</span>
      </div>
    </nav>
  );
}

function NavButton({ icon: Icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-red-600 text-white'
          : 'text-gray-300 hover:bg-gray-700 hover:text-white'
      }`}
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );
}
