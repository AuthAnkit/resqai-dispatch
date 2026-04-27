import React from 'react';

const SEVERITY_CONFIG = {
  Critical: { bg: 'bg-red-100', text: 'text-red-800', dot: 'bg-red-500', pulse: true },
  High:     { bg: 'bg-orange-100', text: 'text-orange-800', dot: 'bg-orange-500', pulse: false },
  Medium:   { bg: 'bg-yellow-100', text: 'text-yellow-800', dot: 'bg-yellow-500', pulse: false },
  Low:      { bg: 'bg-green-100', text: 'text-green-800', dot: 'bg-green-500', pulse: false },
};

const STATUS_CONFIG = {
  pending:      { bg: 'bg-gray-100',   text: 'text-gray-700',   label: 'Pending' },
  acknowledged: { bg: 'bg-blue-100',   text: 'text-blue-700',   label: 'Acknowledged' },
  in_progress:  { bg: 'bg-purple-100', text: 'text-purple-700', label: 'In Progress' },
  resolved:     { bg: 'bg-green-100',  text: 'text-green-700',  label: 'Resolved' },
  cancelled:    { bg: 'bg-red-100',    text: 'text-red-700',    label: 'Cancelled' },
};

export function SeverityBadge({ severity }) {
  const config = SEVERITY_CONFIG[severity] || SEVERITY_CONFIG.Medium;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase ${config.bg} ${config.text}`}>
      <span className={`w-2 h-2 rounded-full ${config.dot} ${config.pulse ? 'animate-pulse' : ''}`} />
      {severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  );
}

export function EscalationBar({ level }) {
  const max = 5;
  const colors = ['bg-green-400', 'bg-yellow-400', 'bg-orange-400', 'bg-red-400', 'bg-red-600'];
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: max }).map((_, i) => (
        <div
          key={i}
          className={`h-2 flex-1 rounded-full ${i < level ? colors[level - 1] : 'bg-gray-200'}`}
        />
      ))}
      <span className="ml-1 text-xs text-gray-600">{level}/{max}</span>
    </div>
  );
}
