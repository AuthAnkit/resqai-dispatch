const { GoogleGenerativeAI } = require('@google/generative-ai');

// Helper: wait ms milliseconds
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Retry with exponential backoff for rate-limit (429) errors
async function retryWithBackoff(fn, maxRetries = 3, baseDelayMs = 5000) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const is429 =
        err?.status === 429 ||
        err?.message?.includes('429') ||
        err?.message?.includes('Too Many Requests');
      const isLast = attempt === maxRetries;

      if (is429 && !isLast) {
        // Use retryDelay hint from Google's error response if available
        let delay = baseDelayMs * Math.pow(2, attempt);
        try {
          const retryInfo = (err?.errorDetails || []).find((d) =>
            (d['@type'] || '').includes('RetryInfo')
          );
          if (retryInfo?.retryDelay) {
            const seconds = parseInt(retryInfo.retryDelay);
            if (!isNaN(seconds)) delay = (seconds + 2) * 1000;
          }
        } catch (_) {}
        console.warn(
          `[AIClassifier] Rate limited (429). Retrying in ${Math.round(delay / 1000)}s… (attempt ${attempt + 1}/${maxRetries})`
        );
        await sleep(delay);
      } else {
        throw err;
      }
    }
  }
}

class AIClassifier {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    // gemini-1.5-flash has a higher free-tier quota than gemini-2.0-flash
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  }

  async classifyIncident(message, location = '') {
    const prompt =
      `You are an emergency classification AI for ResQAI system. ` +
      `Analyze the following emergency report and return ONLY a valid JSON object with no additional text.\n\n` +
      `Emergency Report: "${message}"\n` +
      `Location: "${location}"\n\n` +
      `Classify this emergency and return EXACTLY this JSON structure:\n` +
      `{\n` +
      `  "incident_type": "one of: Fire, Medical Emergency, Security Threat, Gas Leak, Power Outage, Natural Disaster, Elevator Emergency, Water Leak, Other",\n` +
      `  "severity": "one of: Critical, High, Medium, Low",\n` +
      `  "confidence": number between 0 and 1,\n` +
      `  "summary": "brief 10-15 word summary",\n` +
      `  "recommended_actions": ["action 1", "action 2", "action 3", "action 4"],\n` +
      `  "escalation_level": number 1-5 where 5 is most urgent,\n` +
      `  "requires_evacuation": true or false,\n` +
      `  "estimated_response_time": "X minutes",\n` +
      `  "responder_types": ["Security", "Medical", "Fire", "Maintenance", "Management"]\n` +
      `}\n\n` +
      `Rules:\n` +
      `- Fire, Gas Leak, Explosion = Critical severity\n` +
      `- Medical unconscious/not breathing = Critical\n` +
      `- Suspicious person, minor injury = Medium or Low\n` +
      `- Return ONLY valid JSON, no markdown, no explanation\n` +
      `- Be decisive and practical`;

    try {
      // Wrap in retry logic to handle Gemini 429 rate-limit errors gracefully
      const result = await retryWithBackoff(() => this.model.generateContent(prompt));
      const response = await result.response;
      let text = response.text();

      // Clean up the response - remove markdown code blocks if present
      text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

      const classification = JSON.parse(text);

      if (!classification.incident_type || !classification.severity) {
        throw new Error('Invalid classification response');
      }

      return { success: true, data: classification };
    } catch (error) {
      const is429 =
        error?.status === 429 ||
        error?.message?.includes('429') ||
        error?.message?.includes('Too Many Requests');

      if (is429) {
        console.warn('[AIClassifier] Gemini quota exhausted — using keyword fallback.');
      } else {
        console.error('[AIClassifier] Classification error:', error.message);
      }

      return {
        success: false,
        error: error.message,
        data: this.getFallbackClassification(message),
      };
    }
  }

  getFallbackClassification(message) {
    const lowerMessage = message.toLowerCase();

    let incident_type = 'Other';
    let severity = 'Medium';
    let escalation_level = 2;
    let requires_evacuation = false;
    let responder_types = ['Security'];

    if (
      lowerMessage.includes('fire') ||
      lowerMessage.includes('smoke') ||
      lowerMessage.includes('flame')
    ) {
      incident_type = 'Fire';
      severity = 'Critical';
      escalation_level = 5;
      requires_evacuation = true;
      responder_types = ['Security', 'Fire', 'Management'];
    } else if (
      lowerMessage.includes('medical') ||
      lowerMessage.includes('faint') ||
      lowerMessage.includes('unconscious') ||
      lowerMessage.includes('breathing') ||
      lowerMessage.includes('heart') ||
      lowerMessage.includes('injured')
    ) {
      incident_type = 'Medical Emergency';
      severity = 'Critical';
      escalation_level = 5;
      responder_types = ['Medical', 'Security', 'Management'];
    } else if (lowerMessage.includes('gas') || lowerMessage.includes('leak')) {
      incident_type = 'Gas Leak';
      severity = 'Critical';
      escalation_level = 4;
      requires_evacuation = true;
      responder_types = ['Maintenance', 'Security', 'Fire'];
    } else if (
      lowerMessage.includes('suspicious') ||
      lowerMessage.includes('threat') ||
      lowerMessage.includes('intruder')
    ) {
      incident_type = 'Security Threat';
      severity = 'High';
      escalation_level = 3;
      responder_types = ['Security', 'Management'];
    } else if (
      lowerMessage.includes('power') ||
      lowerMessage.includes('electricity')
    ) {
      incident_type = 'Power Outage';
      severity = 'Medium';
      escalation_level = 2;
      responder_types = ['Maintenance', 'Security'];
    }

    return {
      incident_type,
      severity,
      confidence: 0.6,
      summary: message.substring(0, 80),
      recommended_actions: [
        'Alert security team',
        'Assess the situation',
        'Follow safety protocols',
        'Update incident status',
      ],
      escalation_level,
      requires_evacuation,
      estimated_response_time: '3-5 minutes',
      responder_types,
    };
  }

  async generateGuidance(incidentType, severity, location) {
    const prompt =
      `Generate 4-5 specific action steps for responders dealing with:\n` +
      `Incident Type: ${incidentType}\n` +
      `Severity: ${severity}\n` +
      `Location: ${location}\n\n` +
      `Return ONLY a JSON array of strings:\n` +
      `["step 1", "step 2", "step 3", "step 4"]\n\n` +
      `Be specific, actionable, and safety-focused.`;

    try {
      const result = await retryWithBackoff(() => this.model.generateContent(prompt));
      const response = await result.response;
      let text = response.text();
      text = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      return JSON.parse(text);
    } catch (error) {
      return [
        'Assess the situation',
        'Ensure personal safety',
        'Follow emergency protocols',
        'Update status regularly',
      ];
    }
  }
}

module.exports = new AIClassifier();
