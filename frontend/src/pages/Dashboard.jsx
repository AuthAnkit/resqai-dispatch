import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { incidentsAPI } from '../services/api';
import socketService from '../services/socket';
import { SeverityBadge, StatusBadge } from '../components/SeverityBadge';
import Navbar from '../components/Navbar';
import { AlertCircle, CheckCircle, Activity, TrendingUp, Clock, MapPin, User, ChevronRight, XCircle, ExternalLink } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [incidents, setIncidents] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    loadIncidents();
    loadStats();
    socketService.connect();
    socketService.on('incident:created', (inc) => {
      setIncidents((prev) => [inc, ...prev]);
      loadStats();
    });
    socketService.on('incident:updated', (updated) => {
      setIncidents((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      loadStats();
    });
    return () => {
      socketService.off('incident:created');
      socketService.off('incident:updated');
    };
  }, []);

  const loadIncidents = async () => {
    try {
      const r = await incidentsAPI.getAll({ limit: 100 });
      if (r.success) setIncidents(r.incidents);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadStats = async () => {
    try {
      const r = await incidentsAPI.getStats();
      if (r.success) setStats(r.stats);
    } catch (e) { console.error(e); }
  };

  const filtered = incidents.filter((i) => {
    if (filter === 'active')   return ['pending','acknowledged','in_progress'].includes(i.status);
    if (filter === 'resolved') return i.status === 'resolved';
    if (filter === 'critical') return i.severity === 'Critical';
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 py-6">

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard icon={AlertCircle} label="Total"    value={stats.total}    color="bg-blue-500" />
            <StatCard icon={Activity}    label="Active"   value={stats.active}   color="bg-orange-500" />
            <StatCard icon={CheckCircle} label="Resolved" value={stats.resolved} color="bg-green-500" />
            <StatCard icon={TrendingUp}  label="Critical" value={stats.critical} color="bg-red-500" />
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-xl shadow p-4 mb-6 flex flex-wrap gap-2">
          {[
            { key: 'all',      label: 'All',      count: incidents.length },
            { key: 'active',   label: 'Active',   count: stats?.active || 0 },
            { key: 'critical', label: 'Critical', count: stats?.critical || 0 },
            { key: 'resolved', label: 'Resolved', count: stats?.resolved || 0 },
          ].map((f) => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${filter === f.key ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
              {f.label} ({f.count})
            </button>
          ))}
        </div>

        {/* Incidents */}
        {loading ? (
          <div className="flex justify-center py-20"><Activity className="w-10 h-10 text-red-500 animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl shadow p-16 text-center">
            <XCircle className="w-16 h-16 text-gray-200 mx-auto mb-4" />
            <p className="text-gray-600">No incidents found.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((incident) => (
              <IncidentRow
                key={incident.id}
                incident={incident}
                isNew={incident.id === location.state?.newIncident?.id}
                onClick={() => navigate(`/incident/${incident.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white rounded-xl shadow p-5 flex items-center justify-between">
      <div>
        <p className="text-sm text-gray-500 mb-1">{label}</p>
        <p className="text-3xl font-extrabold text-gray-900">{value}</p>
      </div>
      <div className={`${color} p-3 rounded-xl`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
    </div>
  );
}

function IncidentRow({ incident, isNew, onClick }) {
  const timeAgo = formatDistanceToNow(new Date(incident.created_at), { addSuffix: true });
  return (
    <div onClick={onClick}
      className={`bg-white rounded-xl shadow p-5 cursor-pointer hover:shadow-md transition-all flex items-start gap-4 group ${isNew ? 'ring-2 ring-red-500' : ''}`}>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <SeverityBadge severity={incident.severity} />
          <StatusBadge status={incident.status} />
          {incident.requires_evacuation && (
            <span className="px-2 py-0.5 bg-red-600 text-white text-xs font-bold rounded">EVACUATION</span>
          )}
        </div>
        <h3 className="font-bold text-gray-900 mb-1">{incident.incident_type}</h3>
        <p className="text-gray-600 text-sm truncate mb-2">{incident.summary}</p>
        <div className="flex flex-wrap gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{incident.location}</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{timeAgo}</span>
          <span className="flex items-center gap-1"><User className="w-3 h-3" />{incident.userName}</span>
        </div>
      </div>
      <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-red-500 transition-colors flex-shrink-0 mt-2" />
    </div>
  );
}
