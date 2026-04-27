import React from 'react';
import { CheckCircle, AlertCircle, RefreshCw, User, Bot, Clock } from 'lucide-react';

const EVENT_CONFIG = {
  created: { icon: AlertCircle, color: 'text-blue-500', bg: 'bg-blue-50', label: 'Reported' },
  classified: { icon: Bot, color: 'text-purple-500', bg: 'bg-purple-50', label: 'AI Classified' },
  status_change: { icon: RefreshCw, color: 'text-orange-500', bg: 'bg-orange-50', label: 'Status Changed' },
  assigned: { icon: User, color: 'text-teal-500', bg: 'bg-teal-50', label: 'Assigned' },
  auto_escalated: { icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50', label: 'Escalated' },
  resolved: { icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-50', label: 'Resolved' },
  update: { icon: Clock, color: 'text-gray-500', bg: 'bg-gray-50', label: 'Update' },
};

export default function StatusTimeline({ events = [] }) {
  return (
    <div className="relative">
      {/* Vertical line */}
      <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gray-200" />

      <div className="space-y-4">
        {[...events].reverse().map((event, idx) => {
          const config = EVENT_CONFIG[event.type] || EVENT_CONFIG.update;
          const Icon = config.icon;
          const time = new Date(event.timestamp);

          return (
            <div key={event.id || idx} className="relative flex gap-4 pl-2">
              {/* Icon bubble */}
              <div className={`relative z-10 flex-shrink-0 w-8 h-8 rounded-full ${config.bg} flex items-center justify-center ring-2 ring-white`}>
                <Icon className={`w-4 h-4 ${config.color}`} />
              </div>

              {/* Content */}
              <div className="flex-1 pt-1 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-gray-900">{event.message}</p>
                  <time className="flex-shrink-0 text-xs text-gray-500">
                    {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </time>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  {event.actor} · {time.toLocaleDateString()}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
