import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CheckCircle, ArrowRight, AlertTriangle } from 'lucide-react';
import { SeverityBadge } from '../components/SeverityBadge';
import Navbar from '../components/Navbar';

const SEVERITY_COLORS = {
  Critical: 'border-red-500 bg-red-50',
  High:     'border-orange-500 bg-orange-50',
  Medium:   'border-yellow-500 bg-yellow-50',
  Low:      'border-green-500 bg-green-50',
};

export default function Confirmation() {
  const navigate = useNavigate();
  const location = useLocation();
  const incident = location.state?.incident;
  const [countdown, setCountdown] = useState(10);

  // Auto-redirect to dashboard after 10s
  useEffect(() => {
    if (countdown === 0) {
      navigate('/dashboard', { state: { newIncident: incident } });
      return;
    }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, incident, navigate]);

  if (!incident) {
    navigate('/');
    return null;
  }

  const borderClass = SEVERITY_COLORS[incident.severity] || SEVERITY_COLORS.Medium;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-2xl mx-auto px-4 py-12">
        {/* Success Header */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Incident Reported!</h1>
          <p className="text-gray-600">
            Your emergency has been logged and responders have been notified.
          </p>
        </div>

        {/* AI Classification Card */}
        <div className={`border-l-4 rounded-xl p-6 mb-6 ${borderClass}`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">AI Classification Result</h2>
            <SeverityBadge severity={incident.severity} />
          </div>

          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">Incident Type</span>
              <span className="font-semibold text-gray-900">{incident.incident_type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">AI Confidence</span>
              <span className="font-semibold text-gray-900">{(incident.confidence * 100).toFixed(0)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Response Time</span>
              <span className="font-semibold text-gray-900">{incident.estimated_response_time}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Escalation Level</span>
              <span className="font-semibold text-gray-900">{incident.escalation_level}/5</span>
            </div>
            {incident.requires_evacuation && (
              <div className="flex items-center gap-2 mt-2 p-3 bg-red-100 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <span className="font-bold text-red-700">EVACUATION REQUIRED</span>
              </div>
            )}
          </div>
        </div>

        {/* Recommended Actions */}
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <h2 className="text-lg font-bold text-gray-900 mb-3">Recommended Actions</h2>
          <ol className="space-y-2">
            {incident.recommended_actions.map((action, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-red-600 text-white text-xs flex items-center justify-center font-bold">
                  {idx + 1}
                </span>
                <span className="text-gray-700">{action}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Responders Notified */}
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <h2 className="text-lg font-bold text-gray-900 mb-3">Responders Notified</h2>
          <div className="flex flex-wrap gap-2">
            {incident.responder_types.map((type, idx) => (
              <span key={idx} className="px-4 py-2 bg-blue-100 text-blue-800 rounded-full text-sm font-medium flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                {type}
              </span>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="flex flex-col items-center gap-4">
          <button
            onClick={() => navigate('/dashboard', { state: { newIncident: incident } })}
            className="w-full bg-red-600 text-white py-4 rounded-xl font-semibold hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
          >
            View Live Dashboard
            <ArrowRight className="w-5 h-5" />
          </button>
          <p className="text-sm text-gray-500">
            Auto-redirecting to dashboard in <strong>{countdown}</strong> seconds…
          </p>
        </div>
      </div>
    </div>
  );
}
