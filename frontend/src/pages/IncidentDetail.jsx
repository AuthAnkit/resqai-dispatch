import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { incidentsAPI } from '../services/api';
import socketService from '../services/socket';
import { SeverityBadge, StatusBadge, EscalationBar } from '../components/SeverityBadge';
import StatusTimeline from '../components/StatusTimeline';
import Navbar from '../components/Navbar';
import {
  ArrowLeft, MapPin, User, Clock, CheckCircle,
  AlertTriangle, Loader, Bot, Users
} from 'lucide-react';

const STATUS_FLOW = [
  { key: 'acknowledged', label: 'Acknowledge', color: 'bg-blue-600 hover:bg-blue-700' },
  { key: 'in_progress',  label: 'Mark In Progress', color: 'bg-purple-600 hover:bg-purple-700' },
  { key: 'resolved',     label: 'Mark Resolved', color: 'bg-green-600 hover:bg-green-700' },
];

export default function IncidentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    loadIncident();

    const socket = socketService.connect();
    socketService.emit('join:incident', id);

    socketService.on('incident:updated', (updated) => {
      if (updated.id === id) setIncident(updated);
    });

    socketService.on('incident:event', ({ incidentId, event }) => {
      if (incidentId === id) {
        setIncident((prev) => prev ? { ...prev, events: [...prev.events, event] } : prev);
      }
    });

    return () => {
      socketService.off('incident:updated');
      socketService.off('incident:event');
      socketService.emit('leave:incident', id);
    };
  }, [id]);

  const loadIncident = async () => {
    try {
      const result = await incidentsAPI.getById(id);
      if (result.success) setIncident(result.incident);
    } catch (error) {
      console.error('Error loading incident:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (status) => {
    setUpdating(true);
    try {
      await incidentsAPI.updateStatus(id, status, 'Admin');
    } catch (error) {
      alert('Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center h-96">
          <Loader className="w-10 h-10 text-red-600 animate-spin" />
        </div>
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-3xl mx-auto px-4 py-12 text-center">
          <h2 className="text-2xl font-bold text-gray-900">Incident not found</h2>
          <button onClick={() => navigate('/dashboard')} className="mt-4 text-red-600 underline">
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  const nextStatus = STATUS_FLOW.find((s) => s.key !== incident.status && incident.status !== 'resolved');
  const availableActions = STATUS_FLOW.filter((s) => {
    const order = ['pending', 'acknowledged', 'in_progress', 'resolved'];
    return order.indexOf(s.key) > order.indexOf(incident.status);
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Back button */}
        <button
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>

        {/* Header */}
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <SeverityBadge severity={incident.severity} />
                <StatusBadge status={incident.status} />
                {incident.requires_evacuation && (
                  <span className="px-2 py-1 bg-red-600 text-white text-xs font-bold rounded animate-pulse">
                    EVACUATION
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">{incident.incident_type}</h1>
              <p className="text-gray-700">{incident.summary}</p>
            </div>
            <div className="text-right text-sm text-gray-600">
              <div className="flex items-center gap-1 justify-end mb-1">
                <MapPin className="w-4 h-4" />
                {incident.location}
              </div>
              <div className="flex items-center gap-1 justify-end mb-1">
                <User className="w-4 h-4" />
                {incident.userName}
              </div>
              <div className="flex items-center gap-1 justify-end">
                <Clock className="w-4 h-4" />
                {new Date(incident.created_at).toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left column */}
          <div className="space-y-6">
            {/* AI Classification */}
            <div className="bg-white rounded-xl shadow p-6">
              <h2 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Bot className="w-5 h-5 text-purple-600" />
                AI Classification
              </h2>
              <div className="space-y-3 text-sm">
                <Row label="Type" value={incident.incident_type} />
                <Row label="Severity" value={incident.severity} />
                <Row label="Confidence" value={`${(incident.confidence * 100).toFixed(0)}%`} />
                <Row label="Est. Response" value={incident.estimated_response_time} />
                <div>
                  <span className="text-gray-600">Escalation Level</span>
                  <div className="mt-1">
                    <EscalationBar level={incident.escalation_level} />
                  </div>
                </div>
              </div>
            </div>

            {/* Recommended Actions */}
            <div className="bg-white rounded-xl shadow p-6">
              <h2 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-500" />
                Recommended Actions
              </h2>
              <ol className="space-y-2">
                {incident.recommended_actions.map((action, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center font-bold">
                      {idx + 1}
                    </span>
                    <span className="text-gray-700">{action}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Responders */}
            <div className="bg-white rounded-xl shadow p-6">
              <h2 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                Notified Responders
              </h2>
              <div className="flex flex-wrap gap-2">
                {incident.responder_types.map((type, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 bg-blue-100 text-blue-800 text-sm rounded-full flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    {type}
                  </span>
                ))}
              </div>
            </div>

            {/* Status Actions */}
            {incident.status !== 'resolved' && incident.status !== 'cancelled' && (
              <div className="bg-white rounded-xl shadow p-6">
                <h2 className="font-bold text-gray-900 mb-4">Update Status</h2>
                <div className="space-y-2">
                  {availableActions.map((action) => (
                    <button
                      key={action.key}
                      onClick={() => handleStatusUpdate(action.key)}
                      disabled={updating}
                      className={`w-full py-3 rounded-lg text-white font-semibold transition-colors ${action.color} disabled:opacity-50`}
                    >
                      {updating ? 'Updating...' : action.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right column — Timeline */}
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="font-bold text-gray-900 mb-6 flex items-center gap-2">
              <Clock className="w-5 h-5 text-gray-600" />
              Incident Timeline
            </h2>
            <StatusTimeline events={incident.events} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-600">{label}</span>
      <span className="font-semibold text-gray-900">{value}</span>
    </div>
  );
}
