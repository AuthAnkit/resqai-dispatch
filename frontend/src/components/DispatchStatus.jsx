import React, { useState, useEffect } from 'react';

/**
 * DispatchStatus — shows email dispatch result and manual emergency contacts.
 */
export default function DispatchStatus({ incidentId, socket, incidentType, severity }) {
  const [report, setReport]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!socket) return;
    const handler = (data) => {
      if (data.incidentId === incidentId) { setReport(data.report); setLoading(false); }
    };
    socket.on('incident:dispatched', handler);
    return () => socket.off('incident:dispatched', handler);
  }, [socket, incidentId]);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 30_000);
    return () => clearTimeout(t);
  }, []);

  // Emergency numbers to show based on incident type
  const emergencyNumbers = {
    'Fire':               [{ num: '101', label: 'Fire Brigade' }, { num: '112', label: 'National Emergency' }],
    'Gas Leak':           [{ num: '101', label: 'Fire Brigade' }, { num: '112', label: 'National Emergency' }],
    'Medical Emergency':  [{ num: '108', label: 'Ambulance (EMRI)' }, { num: '112', label: 'National Emergency' }],
    'Security Threat':    [{ num: '100', label: 'Police' }, { num: '112', label: 'National Emergency' }],
    'Natural Disaster':   [{ num: '112', label: 'National Emergency' }, { num: '101', label: 'Fire Brigade' }],
  };
  const numbers = emergencyNumbers[incidentType] || [{ num: '112', label: 'National Emergency' }];

  const emailData = report?.channels?.email;
  let emailStatus = '⏳ Pending…';
  let emailColor  = 'text-yellow-400';
  if (!loading && emailData) {
    if (emailData.skipped) { emailStatus = '⏭️ Skipped (no recipients)'; emailColor = 'text-gray-400'; }
    else if (Array.isArray(emailData)) {
      const ok = emailData.filter(r => r.success !== false).length;
      emailStatus = ok > 0 ? `✅ ${ok} email(s) sent` : '❌ Failed';
      emailColor  = ok > 0 ? 'text-green-400' : 'text-red-400';
    }
  }

  return (
    <div className="space-y-3">

      {/* Email dispatch status */}
      <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-900">
          <div className="flex items-center gap-2">
            <span>📧</span>
            <h3 className="font-semibold text-white text-sm">Email Dispatch</h3>
          </div>
          {loading && <span className="flex items-center gap-1.5 text-xs text-yellow-400"><span className="w-2 h-2 rounded-full bg-yellow-400 animate-ping inline-block"/>Sending…</span>}
        </div>
        <div className="px-4 py-3 flex items-center justify-between">
          <span className="text-sm text-gray-300">Managers & Admins notified</span>
          <span className={`text-sm font-semibold ${emailColor}`}>{emailStatus}</span>
        </div>
      </div>

      {/* Manual emergency contacts */}
      <div className="bg-gray-800 rounded-xl border border-red-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-red-900 bg-red-950 flex items-center gap-2">
          <span>🚨</span>
          <h3 className="font-semibold text-red-300 text-sm">Call Emergency Services Now</h3>
        </div>
        <div className="px-4 py-3 space-y-2">
          {numbers.map(({ num, label }) => (
            <a
              key={num}
              href={`tel:${num}`}
              className="flex items-center justify-between bg-red-900 hover:bg-red-800 transition rounded-lg px-3 py-2.5 group"
            >
              <span className="text-sm text-red-200">{label}</span>
              <span className="text-lg font-bold text-white group-hover:scale-110 transition">📞 {num}</span>
            </a>
          ))}
        </div>
        <p className="px-4 pb-3 text-xs text-gray-500 italic">
          Tap a number above to call directly from your device.
        </p>
      </div>

    </div>
  );
}
