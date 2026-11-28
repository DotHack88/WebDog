// src/components/EmailModal.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Mail, MessageSquare, X, Copy } from 'lucide-react';
import { sendViaEmailJS, loadConfig as loadEmailConfig } from '../utils/email.js';

/**
 * EmailModal — invio manuale/automatico email a seguito di prenotazione o contatto.
 * Fa affidamento su src/utils/email.js per la chiamata API EmailJS.
 */
export default function EmailModal({ data, onClose, triggerToast, addNotificationLog }) {
  const [sendingStatus, setSendingStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const hasSentRef = useRef(false);

  // Config da localStorage + env fallback
  const config = useMemo(() => loadEmailConfig(), []);

  const adminEmail = config.adminEmail || '';

  const handleSendEmailJS = async () => {
    setSendingStatus('sending');
    try {
      if (!config.emailjsServiceId || !config.emailjsTemplateId || !config.emailjsPublicKey) {
        throw new Error("Chiavi EmailJS non configurate. Configurale nell'Area Admin.");
      }
      const result = await sendViaEmailJS({
        to_name:    'Admin WebDog',
        to_email:   adminEmail,
        reply_to:   data.clientEmail || data.toEmail,
        subject:    data.subject,
        message:    data.bodyText,
        message_html: data.bodyHtml,
      });
      if (!result.ok) throw new Error(result.error || `Errore EmailJS`);

      setSendingStatus('success');
      triggerToast('Email Inviata', `Notifica inviata con successo a ${adminEmail}!`, 'success', 'EmailJS API');
      addNotificationLog(data.subject, `A: ${adminEmail} (da: ${data.toEmail}) - Metodo: EmailJS - Stato: Successo`, 'Email');
    } catch (err) {
      setSendingStatus('error');
      setErrorMessage(err.message);
      triggerToast('Errore Invio', err.message, 'error', 'EmailJS API');
    }
  };

  // Auto-send al mount se configurato
  useEffect(() => {
    if (hasSentRef.current) return;
    hasSentRef.current = true;

    if (config.method === 'emailjs' && config.emailjsServiceId && config.emailjsTemplateId && config.emailjsPublicKey) {
      handleSendEmailJS();
    } else if (config.method === 'simulated') {
      const timer = setTimeout(() => {
        setSendingStatus('success');
        addNotificationLog(data.subject, `A: ${data.toEmail} - Metodo: Simulatore - Stato: Successo`, 'Email');
      }, 1200);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const triggerMailto = () => {
    const mailtoUrl = `mailto:${adminEmail}?cc=${encodeURIComponent(data.toEmail)}&subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(data.bodyText)}`;
    window.location.href = mailtoUrl;
    addNotificationLog(data.subject, `A: ${adminEmail} (CC: ${data.toEmail}) - Metodo: Mailto`, 'Email');
  };

  const triggerWhatsApp = () => {
    const PHONE_NUMBER = '393467251989';
    const waText = encodeURIComponent(data.whatsappText || data.bodyText);
    window.open(`https://wa.me/${PHONE_NUMBER}?text=${waText}`, '_blank');
    addNotificationLog(`WhatsApp: ${data.subject}`, `A: Gestore - Stato: Aperto`, 'WhatsApp');
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(data.bodyText);
    triggerToast('Copiato', 'Testo dell\'email copiato negli appunti.', 'info', 'System');
  };

  return (
    <div className="lightbox" style={{ zIndex: 9999 }}>
      <div className="glass-panel" style={{
        width: '95%',
        maxWidth: '600px',
        padding: '30px',
        background: 'rgba(255, 255, 255, 0.95)',
        borderRadius: '16px',
        border: '1px solid rgba(255, 255, 255, 0.5)',
        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.25)',
        animation: 'fadeIn 0.3s ease-out',
        position: 'relative'
      }}>
        <button onClick={onClose} style={{
          position: 'absolute', top: '16px', right: '16px',
          background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b'
        }}>
          <X size={24} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
          <div style={{ background: '#ccfbf1', color: '#0f766e', width: '44px', height: '44px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Mail size={22} style={{ color: '#0f766e' }} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <h3 style={{ fontWeight: 800, fontSize: '1.25rem', color: '#0f2d2a', margin: 0 }}>
              {data.type === 'booking' ? 'Invio Dettagli Appuntamento' : 'Invio Messaggio Contatto'}
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0 }}>
              Gestisci l&apos;invio delle informazioni al cliente e all&apos;operatore.
            </p>
          </div>
        </div>

        <div style={{
          background: sendingStatus === 'sending' ? '#f0f9ff' :
                      sendingStatus === 'success' ? '#ecfdf5' :
                      sendingStatus === 'error'   ? '#fef2f2' : '#f8fafc',
          border: `1px solid ${
            sendingStatus === 'sending' ? '#bae6fd' :
            sendingStatus === 'success' ? '#a7f3d0' :
            sendingStatus === 'error'   ? '#fecaca' : '#e2e8f0'
          }`,
          color: sendingStatus === 'sending' ? '#0369a1' :
                 sendingStatus === 'success' ? '#047857' :
                 sendingStatus === 'error'   ? '#b91c1c' : '#475569',
          padding: '12px 16px', borderRadius: '8px',
          fontSize: '0.85rem', fontWeight: 600, marginBottom: '20px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left'
        }}>
          <span>
            {sendingStatus === 'sending' && '⏳ Invio automatico tramite EmailJS in corso...'}
            {sendingStatus === 'success' && (
              config.method === 'emailjs'
                ? '🟢 Email inviata automaticamente al cliente con successo!'
                : config.method === 'simulated'
                ? '💻 Invio simulato completato (dettagli salvati nel log admin).'
                : '📬 Pronto per l\'invio manuale tramite la tua applicazione email.'
            )}
            {sendingStatus === 'error' && `❌ Errore EmailJS: ${errorMessage}`}
            {sendingStatus === 'idle' && '📬 Scegli una delle opzioni sottostanti per inviare.'}
          </span>
          {sendingStatus === 'error' && (
            <button onClick={handleSendEmailJS} style={{ padding: '4px 10px', fontSize: '0.75rem', borderRadius: '4px' }}>Riprova</button>
          )}
        </div>

        {/* Preview */}
        <div style={{ marginBottom: '24px', textAlign: 'left' }}>
          <span className="badge" style={{ marginBottom: '8px' }}>ANTEPRIMA EMAIL</span>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', fontSize: '0.85rem', lineHeight: 1.6, maxHeight: '180px', overflowY: 'auto' }}>
            <p style={{ margin: '0 0 8px 0', borderBottom: '1px dashed #cbd5e1', paddingBottom: '6px' }}>
              <strong>A:</strong> {data.toEmail} ({data.toName})<br />
              <strong>Oggetto:</strong> {data.subject}
            </p>
            <pre style={{ margin: 0, fontFamily: 'inherit', whiteSpace: 'pre-wrap' }}>{data.bodyText}</pre>
          </div>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
          <button className="btn btn-outline" style={{ padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.9rem', borderColor: '#0f766e', color: '#0f766e' }} onClick={triggerMailto}>
            <Mail size={16} /> Apri Client Mail
          </button>
          <button className="btn btn-secondary" style={{ padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.9rem', background: '#25D366', color: 'white', border: 'none' }} onClick={triggerWhatsApp}>
            <MessageSquare size={16} /> WhatsApp Gestore
          </button>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn btn-outline" style={{ flex: 1, padding: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '0.85rem' }} onClick={handleCopyText}>
            <Copy size={14} /> Copia Testo Email
          </button>
          <button className="btn btn-primary" style={{ flex: 1, padding: '10px', fontSize: '0.85rem' }} onClick={onClose}>
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
