/**
 * ResQAI — Dispatch Service (Email Only)
 *
 * Sends email alerts to managers/admins when an incident is created.
 * Emergency services (100/101/108) and on-site staff are notified
 * manually by the user — contact numbers shown on the dashboard.
 */

const emailService = require('./emailService');

function fromEnv(key) {
  return (process.env[key] || '').split(',').map((s) => s.trim()).filter(Boolean);
}

async function logDispatchEvent(db, incidentId, channel, result) {
  try {
    const { v4: uuidv4 } = require('uuid');
    const ref = db().collection('incidents').doc(incidentId);
    const doc = await ref.get();
    if (!doc.exists) return;
    const existing = doc.data();
    const event = {
      id: uuidv4(), type: 'dispatch',
      message: `${channel}: ${result.success !== false ? '✅ dispatched' : '❌ failed — ' + (result.error || '')}`,
      timestamp: new Date().toISOString(), actor: 'AutoDispatch',
    };
    await ref.update({ events: [...(existing.events || []), event], updated_at: new Date().toISOString() });
  } catch (err) {
    console.error('[Dispatch] Log error:', err.message);
  }
}

async function dispatchAll(incident, db, io) {
  const report = { incidentId: incident.id, timestamp: new Date().toISOString(), channels: {} };

  console.log(`\n[Dispatch] 📧 Dispatching email — ${incident.incident_type} | ${incident.severity}`);

  const adminEmails = fromEnv('ADMIN_EMAIL_RECIPIENTS');

  if (adminEmails.length > 0) {
    try {
      const results = await emailService.broadcastIncidentAlert(adminEmails, incident);
      report.channels.email = results;
      const ok = results.filter((r) => r.success !== false).length;
      await logDispatchEvent(db, incident.id, 'Email', { success: ok > 0, detail: `${ok}/${adminEmails.length} sent` });
      console.log(`[Dispatch] ✅ Email: ${ok}/${adminEmails.length} sent`);
    } catch (err) {
      console.error('[Dispatch] ❌ Email error:', err.message);
      report.channels.email = { success: false, error: err.message };
    }
  } else {
    report.channels.email = { skipped: true, reason: 'No ADMIN_EMAIL_RECIPIENTS configured' };
  }

  if (io) io.emit('incident:dispatched', { incidentId: incident.id, report });
  return report;
}

async function dispatchEscalation(incident, db, io) {
  const adminEmails = fromEnv('ADMIN_EMAIL_RECIPIENTS');
  if (adminEmails.length > 0) await emailService.broadcastIncidentAlert(adminEmails, incident);
  if (io) io.emit('incident:escalated', { incidentId: incident.id });
}

module.exports = { dispatchAll, dispatchEscalation };
