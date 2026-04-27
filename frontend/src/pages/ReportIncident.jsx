import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { incidentsAPI } from '../services/api';
import Navbar from '../components/Navbar';
import { MapPin, Send, Flame, Heart, Shield, Zap, Droplet, Wind, Loader } from 'lucide-react';

const EMERGENCY_TYPES = [
  { type: 'Fire',     icon: Flame,  color: 'bg-red-500 hover:bg-red-600',      query: 'Fire emergency reported' },
  { type: 'Medical',  icon: Heart,  color: 'bg-pink-500 hover:bg-pink-600',    query: 'Medical emergency, person needs help' },
  { type: 'Security', icon: Shield, color: 'bg-purple-500 hover:bg-purple-600',query: 'Security threat detected' },
  { type: 'Power',    icon: Zap,    color: 'bg-yellow-500 hover:bg-yellow-600',query: 'Power outage reported' },
  { type: 'Water',    icon: Droplet,color: 'bg-blue-500 hover:bg-blue-600',    query: 'Water leak detected' },
  { type: 'Gas',      icon: Wind,   color: 'bg-orange-500 hover:bg-orange-600',query: 'Gas leak smell in area' },
];

export default function ReportIncident() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ message: '', location: '', userName: '' });

  const submitIncident = async (data) => {
    setLoading(true);
    try {
      const result = await incidentsAPI.create({ ...data, userId: 'user_' + Date.now() });
      if (result.success) navigate('/confirmation', { state: { incident: result.incident } });
    } catch (error) {
      alert('Failed to report incident. Is the backend running on port 5000?');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickReport = (e) =>
    submitIncident({ message: e.query, location: formData.location || 'Unknown', source: 'quick_button', userName: formData.userName || 'Anonymous' });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.message.trim()) return alert('Please describe the emergency');
    submitIncident({ message: formData.message, location: formData.location || 'Unknown', source: 'text', userName: formData.userName || 'Anonymous' });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="bg-gradient-to-r from-red-700 to-red-500 text-white py-10 px-4 text-center">
        <h1 className="text-4xl font-extrabold mb-2">Report an Emergency</h1>
        <p className="text-red-100 text-lg">AI-powered triage · Instant responder alerts · Real-time tracking</p>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white rounded-2xl shadow p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">⚡ Quick Report</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {EMERGENCY_TYPES.map((e) => {
              const Icon = e.icon;
              return (
                <button key={e.type} onClick={() => handleQuickReport(e)} disabled={loading}
                  className={`${e.color} text-white p-5 rounded-xl transition-all transform hover:scale-105 active:scale-95 disabled:opacity-50`}>
                  <Icon className="w-7 h-7 mx-auto mb-2" />
                  <div className="font-semibold text-sm">{e.type}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">📝 Describe Emergency</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Your Name</label>
              <input type="text" placeholder="John Doe (optional)" value={formData.userName}
                onChange={(e) => setFormData({ ...formData, userName: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1"><MapPin className="inline w-4 h-4 mr-1" />Location</label>
              <input type="text" placeholder="Room 203, Lobby, Floor 4..." value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Emergency Description *</label>
              <textarea placeholder="Describe what's happening... e.g. 'Fire in kitchen', 'Person collapsed in lobby'"
                value={formData.message} onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                rows={4} required className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none resize-none" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full bg-red-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-red-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
              {loading ? <><Loader className="w-5 h-5 animate-spin" /> Analyzing with AI…</> : <><Send className="w-5 h-5" /> Report Emergency</>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
