// ============================================================
// src/utils/email.js — EmailJS send helper (unificato)
//
// Funziona con configurazione da localStorage (admin panel) o
// dalle variabili d'ambiente Vite come fallback.
// ============================================================

const EMAILJS_API_URL = 'https://api.emailjs.com/api/v1.0/email/send';

/** Load email config from localStorage or env fallback */
export function loadConfig() {
  try {
    const saved = localStorage.getItem('webdog_email_config');
    if (saved) return JSON.parse(saved);
  } catch { /* ignore */ }
  return {
    method: 'emailjs',
    emailjsServiceId: import.meta.env.VITE_EMAILJS_SERVICE_ID || '',
    emailjsTemplateId: import.meta.env.VITE_EMAILJS_TEMPLATE_ID || '',
    emailjsPublicKey: import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '',
    adminEmail: import.meta.env.VITE_ADMIN_EMAIL || '',
  };
}

/** Configura le credenziali EmailJS salvandole in localStorage. */
export function saveEmailConfig(config) {
  localStorage.setItem('webdog_email_config', JSON.stringify(config));
}

/**
 * Invia una email via EmailJS REST API.
 * @param {{ to_name, to_email, reply_to, subject, message, message_html }} params
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function sendViaEmailJS(params) {
  const config = loadConfig();
  if (config.method !== 'emailjs') {
    return { ok: false, error: 'Metodo non emailjs' };
  }
  if (!config.emailjsServiceId || !config.emailjsTemplateId || !config.emailjsPublicKey) {
    return { ok: false, error: 'Chiavi EmailJS non configurate.' };
  }

  try {
    const response = await fetch(EMAILJS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id:   config.emailjsServiceId,
        template_id:  config.emailjsTemplateId,
        user_id:      config.emailjsPublicKey,
        template_params: {
          to_name:      params.to_name || 'Admin WebDog',
          to_email:     params.to_email || config.adminEmail || '',
          reply_to:     params.reply_to || '',
          subject:      params.subject || '',
          message:      params.message || '',
          message_html: params.message_html || '',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return { ok: false, error: errText || `HTTP ${response.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message || 'Errore di rete' };
  }
}
