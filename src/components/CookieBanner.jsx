// src/components/CookieBanner.jsx
import React from 'react';
import { initGA } from '../analytics.js';

export default function CookieBanner() {
  const STORAGE_KEY = 'webdog_cookie_consent';
  const [visible, setVisible] = React.useState(() => !localStorage.getItem(STORAGE_KEY));
  const [showDetails, setShowDetails] = React.useState(false);

  const handleAccept = () => {
    localStorage.setItem(STORAGE_KEY, 'accepted');
    setVisible(false);
    initGA(); // avvia GA4 solo dopo il consenso esplicito
  };

  const handleReject = () => {
    localStorage.setItem(STORAGE_KEY, 'rejected');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <>
      <style>{`
        @keyframes slideInUp {
          from { transform: translateY(100%); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
      `}</style>
      <div style={{
        position: 'fixed',
        bottom: 0, left: 0, right: 0,
        zIndex: 9000,
        background: 'rgba(4, 47, 46, 0.97)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid rgba(45,212,191,0.2)',
        padding: '20px 24px',
        animation: 'slideInUp 0.4s cubic-bezier(0.16,1,0.3,1)'
      }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px' }}>
          {/* Text */}
          <div style={{ flex: 1, minWidth: '260px' }}>
            <p style={{ margin: '0 0 4px 0', fontWeight: 700, color: '#f0fdfa', fontSize: '0.95rem' }}>
              🍪 Questo sito usa i cookie
            </p>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#99f6e4', lineHeight: 1.5 }}>
              Utilizziamo cookie tecnici necessari e, con il tuo consenso, cookie analitici (Google Analytics) per migliorare l&apos;esperienza e le prestazioni del sito.
              {' '}
              <button
                onClick={() => setShowDetails(!showDetails)}
                style={{ background: 'none', border: 'none', color: '#2dd4bf', cursor: 'pointer', textDecoration: 'underline', fontSize: '0.82rem', padding: 0 }}
              >
                {showDetails ? 'Mostra meno ▲' : 'Maggiori informazioni ▼'}
              </button>
            </p>
            {showDetails && (
              <div style={{ marginTop: '10px', fontSize: '0.78rem', color: '#5eead4', lineHeight: 1.6, background: 'rgba(255,255,255,0.05)', padding: '10px 14px', borderRadius: '8px' }}>
                <p style={{ margin: '0 0 6px 0' }}><strong style={{ color: '#f0fdfa' }}>Cookie tecnici</strong> — Necessari al funzionamento del sito (prenotazioni, sessione). Non richiedono consenso.</p>
                <p style={{ margin: 0 }}><strong style={{ color: '#f0fdfa' }}>Cookie analitici</strong> — Google Analytics 4 (con IP anonimizzato). Ci permettono di capire come gli utenti navigano il sito. Attivati solo con il tuo consenso.</p>
              </div>
            )}
          </div>
          {/* Buttons */}
          <div style={{ display: 'flex', gap: '10px', flexShrink: 0, flexWrap: 'wrap' }}>
            <button
              onClick={handleReject}
              style={{
                background: 'transparent', border: '1px solid rgba(45,212,191,0.4)',
                color: '#99f6e4', padding: '9px 20px', borderRadius: '8px',
                fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
                transition: 'all 0.2s'
              }}
              onMouseOver={e => e.currentTarget.style.borderColor = '#2dd4bf'}
              onMouseOut={e => e.currentTarget.style.borderColor = 'rgba(45,212,191,0.4)'}
            >
              Solo necessari
            </button>
            <button
              onClick={handleAccept}
              style={{
                background: '#10b981', border: 'none',
                color: 'white', padding: '9px 24px', borderRadius: '8px',
                fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(16,185,129,0.35)',
                transition: 'all 0.2s'
              }}
              onMouseOver={e => e.currentTarget.style.background = '#059669'}
              onMouseOut={e => e.currentTarget.style.background = '#10b981'}
            >
              Accetta tutti ✓
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
