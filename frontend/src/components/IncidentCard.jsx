import React, { useState } from 'react';
import { incidentsAPI } from '../services/api';
import { 
  Clock, 
  MapPin, 
  AlertTriangle, 
  CheckCircle, 
  ChevronDown, 
  ChevronUp,
  User,
  Calendar
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function IncidentCard({ incident, onUpdate, isNew }) {
  const [expanded, setExpanded] = useState(isNew || false);
  const [updating, setUpdating] = useState(false);

  const getSeverityClass = (severity) => {
    const classes = {
      Critical: 'severity-critical',
      High: 'severity-high',
      Medium: 'severity-medium',
      Low: 'severity-low',
    };
    return classes[severity] || 'severity-medium';
  };

  const getStatusClass = (status) => {
    const classes = {
      pending: 'status-pending',
      acknowledged: 'status-acknowledged',
      in_progress: 'status-in_progress',
      resolved: 'status-resolved',
      cancelled: 'status-cancelled',
    };
    return classes[status] || 'status-pending';
  };

  const handleStatusChange = async (newStatus) => {
    setUpdating(true);
    try {
      await incidentsAPI.updateStatus(incident.id, newStatus, 'Admin');
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  const timeAgo = formatDistanceToNow(new Date(incident.created_at), { addSuffix: true });

  return (
    <div
      className={`bg-white rounded-lg shadow-md overflow-hidden transition-all ${
        isNew ? 'ring-2 ring-red-500 animate-pulse' : ''
      }`}
    >
      {/* Header */}
      <div
        className="p-4 cursor-pointer hover:bg-gray-50"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <span className={`severity-badge ${getSeverityClass(incident.severity)}`}>
                {incident.severity}
              </span>
              <span className={`status-badge ${getStatusClass(incident.status)}`}>
                {incident.status.replace('_', ' ')}
              </span>
              {incident.requires_evacuation && (
                <span className="px-2 py-1 bg-red-600 text-white text-xs font-bold rounded">
                  EVACUATION
                </span>
              )}
            </div>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              {incident.incident_type}
            </h3>
            
            <p className="text-gray-700 mb-2">{incident.summary}</p>
            
            <div className="flex flex-wrap gap-4 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                {incident.location}
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {timeAgo}
              </div>
              <div className="flex items-center gap-1">
                <User className="w-4 h-4" />
                {incident.userName}
              </div>
            </div>
          </div>
          
          <button className="p-2 hover:bg-gray-200 rounded-lg ml-4">
            {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="border-t border-gray-200 p-4 bg-gray-50">
          {/* AI Classification Details */}
          <div className="mb-4">
            <h4 className="font-semibold text-gray-900 mb-2">AI Classification</h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-gray-600">Confidence:</span>{' '}
                <span className="font-medium">{(incident.confidence * 100).toFixed(0)}%</span>
              </div>
              <div>
                <span className="text-gray-600">Escalation Level:</span>{' '}
                <span className="font-medium">{incident.escalation_level}/5</span>
              </div>
              <div>
                <span className="text-gray-600">Response Time:</span>{' '}
                <span className="font-medium">{incident.estimated_response_time}</span>
              </div>
            </div>
          </div>

          {/* Recommended Actions */}
          <div className="mb-4">
            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Recommended Actions
            </h4>
            <ul className="space-y-1">
              {incident.recommended_actions.map((action, idx) => (
                <li key={idx} className="text-sm text-gray-700 flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Responder Types */}
          <div className="mb-4">
            <h4 className="font-semibold text-gray-900 mb-2">Required Responders</h4>
            <div className="flex flex-wrap gap-2">
              {incident.responder_types.map((type, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full"
                >
                  {type}
                </span>
              ))}
            </div>
          </div>

          {/* Timeline */}
          <div className="mb-4">
            <h4 className="font-semibold text-gray-900 mb-2">Timeline</h4>
            <div className="space-y-2">
              {incident.events.map((event) => (
                <div key={event.id} className="flex gap-2 text-sm">
                  <div className="flex-shrink-0 w-20 text-gray-600">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </div>
                  <div className="flex-1">
                    <span className="font-medium">{event.message}</span>
                    <span className="text-gray-600"> — {event.actor}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Status Actions */}
          <div>
            <h4 className="font-semibold text-gray-900 mb-2">Update Status</h4>
            <div className="flex flex-wrap gap-2">
              {['acknowledged', 'in_progress', 'resolved'].map((status) => (
                <button
                  key={status}
                  onClick={() => handleStatusChange(status)}
                  disabled={updating || incident.status === status}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    incident.status === status
                      ? 'bg-gray-300 text-gray-600 cursor-not-allowed'
                      : 'bg-red-600 text-white hover:bg-red-700'
                  }`}
                >
                  {updating ? 'Updating...' : status.replace('_', ' ').toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
