/**
 * ResQAI — Email Dispatch Service (Nodemailer + SMTP / SendGrid)
 *
 * Sends HTML email alerts to building managers and admins on every new incident.
 * Supports any SMTP provider (Gmail, SendGrid, SMTP relay, etc.)
 */

const nodemailer = require('nodemailer');

// Severity → hex colour for email badge
const SEVERITY_COLOR = {
  Critical: '#dc2626', // red-600
  High:     '#ea580c', // orange-600
  Medium:   '#ca8a04', // yellow-600
  Low:      '#16a34a', // green-600
};

const TYPE_EMOJI = {
  'Fire':               '🔥',
  'Medical Emergency':  '🚑',
  'Security Threat':    '🚨',
  'Gas Leak':           '☠️',
  'Power Outage':       '⚡',
  'Natural Disaster':   '🌪️',
  'Elevator Emergency': '🛗',
  'Water Leak':         '💧',
  'Other':              '⚠️',
};

class EmailService {
  constructor() {
    this.transporter = null;
    this.fromAddress  = process.env.EMAIL_FROM || 'resqai@yourdomain.com';
    this._init();
  }

  _init() {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
      console.warn('[EmailService] ⚠️  SMTP credentials missing — email dispatch disabled');
      return;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    console.log('[EmailService] ✅ Email transporter initialised');
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Send single email
  // ─────────────────────────────────────────────────────────────────────────

  async sendEmail(to, subject, html, text) {
    if (!this.transporter) return this._mockLog(to, subject);

    try {
      const info = await this.transporter.sendMail({
        from: `"ResQAI Emergency System" <${this.fromAddress}>`,
        to,
        subject,
        text,
        html,
      });
      console.log(`[EmailService] 📧 Email sent to ${to} — MsgID: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      console.error(`[EmailService] ❌ Email failed to ${to}:`, err.message);
      return { success: false, error: err.message };
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Broadcast incident alert to all managers / admins
  // ─────────────────────────────────────────────────────────────────────────

  async broadcastIncidentAlert(recipients, incident) {
    const subject = this._buildSubject(incident);
    const html    = this._buildHTML(incident);
    const text    = this._buildText(incident);

    const results = await Promise.allSettled(
      recipients.map((to) => this.sendEmail(to, subject, html, text))
    );

    return results.map((r, i) => ({
      to: recipients[i],
      ...(r.status === 'fulfilled' ? r.value : { success: false, error: r.reason }),
    }));
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Dispatch summary email (sent after all channels have fired)
  // ─────────────────────────────────────────────────────────────────────────

  async sendDispatchSummary(adminEmails, incident, dispatchResults) {
    const subject = `[ResQAI] Dispatch Summary — ${incident.incident_type} (${incident.id.slice(0, 8)})`;
    const html    = this._buildSummaryHTML(incident, dispatchResults);

    return Promise.allSettled(
      adminEmails.map((to) => this.sendEmail(to, subject, html, 'Dispatch summary (HTML only).'))
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // HTML builders
  // ─────────────────────────────────────────────────────────────────────────

  _buildSubject(incident) {
    const urgency = incident.severity === 'Critical' || incident.severity === 'High'
      ? '🚨 URGENT: '
      : '';
    return `${urgency}[ResQAI] ${incident.incident_type} — ${incident.severity} at ${incident.location}`;
  }

  _buildText(incident) {
    return (
      `EMERGENCY ALERT — ResQAI\n` +
      `========================\n\n` +
      `Type     : ${incident.incident_type}\n` +
      `Severity : ${incident.severity}\n` +
      `Location : ${incident.location}\n` +
      `Reported : ${incident.created_at}\n\n` +
      `Summary  : ${incident.summary}\n\n` +
      `Actions  :\n${(incident.recommended_actions || []).map((a) => `  • ${a}`).join('\n')}\n\n` +
      `Incident ID : ${incident.id}\n` +
      `Evacuation  : ${incident.requires_evacuation ? 'YES' : 'No'}\n`
    );
  }

  _buildHTML(incident) {
    const sevColor   = SEVERITY_COLOR[incident.severity] || '#6b7280';
    const typeEmoji  = TYPE_EMOJI[incident.incident_type] || '⚠️';
    const actions    = (incident.recommended_actions || [])
      .map((a) => `<li style="margin:4px 0;">${a}</li>`)
      .join('');
    const evacBanner = incident.requires_evacuation
      ? `<div style="background:#fef2f2;border-left:4px solid #dc2626;padding:12px 16px;margin:16px 0;font-weight:bold;color:#991b1b;">
           🚨 EVACUATION REQUIRED — Initiate building evacuation procedures immediately.
         </div>`
      : '';

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background:#f3f4f6;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.1);">

        <!-- Header -->
        <tr>
          <td style="background:#1e293b;padding:24px 32px;">
            <p style="margin:0;color:#94a3b8;font-size:12px;letter-spacing:2px;text-transform:uppercase;">Emergency Response System</p>
            <h1 style="margin:4px 0 0;color:#ffffff;font-size:24px;">ResQAI Alert</h1>
          </td>
        </tr>

        <!-- Severity banner -->
        <tr>
          <td style="background:${sevColor};padding:12px 32px;">
            <p style="margin:0;color:#ffffff;font-size:15px;font-weight:bold;">
              ${typeEmoji} ${incident.incident_type} &nbsp;•&nbsp;
              <span style="background:rgba(255,255,255,0.25);border-radius:4px;padding:2px 10px;">${incident.severity} Severity</span>
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:28px 32px;">
            ${evacBanner}

            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px;width:120px;">📍 Location</td>
                <td style="padding:6px 0;font-weight:bold;font-size:14px;color:#1e293b;">${incident.location}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px;">🕐 Reported</td>
                <td style="padding:6px 0;font-size:14px;color:#374151;">${new Date(incident.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px;">⏱️ Response ETA</td>
                <td style="padding:6px 0;font-size:14px;color:#374151;">${incident.estimated_response_time || 'ASAP'}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#6b7280;font-size:13px;">👥 Responders</td>
                <td style="padding:6px 0;font-size:14px;color:#374151;">${(incident.responder_types || []).join(', ')}</td>
              </tr>
            </table>

            <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0;">

            <h3 style="margin:0 0 8px;color:#1e293b;font-size:15px;">Incident Summary</h3>
            <p style="margin:0 0 20px;color:#374151;line-height:1.6;">${incident.summary || incident.message}</p>

            <h3 style="margin:0 0 10px;color:#1e293b;font-size:15px;">Recommended Actions</h3>
            <ul style="margin:0;padding-left:20px;color:#374151;line-height:1.8;">
              ${actions}
            </ul>

            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:14px 18px;margin-top:24px;">
              <p style="margin:0;font-size:12px;color:#64748b;">
                <strong>Incident ID:</strong> ${incident.id}<br>
                <strong>Escalation Level:</strong> ${incident.escalation_level}/5<br>
                <strong>AI Confidence:</strong> ${Math.round((incident.confidence || 0) * 100)}%
              </p>
            </div>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f8fafc;border-top:1px solid #e5e7eb;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:11px;color:#9ca3af;">
              This is an automated alert from ResQAI Emergency Response System.<br>
              Do not reply to this email. Contact your building command centre for updates.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
  }

  _buildSummaryHTML(incident, results) {
    const rows = Object.entries(results)
      .map(([channel, data]) => {
        const status = data.success !== false
          ? '<span style="color:#16a34a;">✅ Sent</span>'
          : `<span style="color:#dc2626;">❌ Failed (${data.error || 'unknown'})</span>`;
        return `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#374151;">${channel}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:13px;">${status}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:12px;color:#6b7280;">${JSON.stringify(data.detail || '')}</td>
        </tr>`;
      })
      .join('');

    return `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;padding:24px;">
      <h2 style="color:#1e293b;">Dispatch Summary — ${incident.incident_type}</h2>
      <p style="color:#6b7280;">Incident ID: ${incident.id}</p>
      <table width="100%" style="border-collapse:collapse;border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
        <thead><tr style="background:#f8fafc;">
          <th style="padding:10px 12px;text-align:left;font-size:12px;text-transform:uppercase;color:#6b7280;">Channel</th>
          <th style="padding:10px 12px;text-align:left;font-size:12px;text-transform:uppercase;color:#6b7280;">Status</th>
          <th style="padding:10px 12px;text-align:left;font-size:12px;text-transform:uppercase;color:#6b7280;">Detail</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </body></html>`;
  }

  _mockLog(to, subject) {
    console.log(`[EmailService] 🔇 [DRY RUN] → ${to}: ${subject}`);
    return { success: true, mock: true };
  }
}

module.exports = new EmailService();
