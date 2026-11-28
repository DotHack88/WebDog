// src/components/AdminToggle.jsx
import React from 'react';
import { Eye } from 'lucide-react';

/** Pulsante flottante per aprire la dashboard admin dall&apos;angolo in basso a destra della homepage. */
export default function AdminToggle({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="admin-badge-toggle"
      title="Clicca per aprire la dashboard gestionale amministratore"
      style={{
        position: 'fixed',
        bottom: '28px',
        left: '28px',
        zIndex: 1050,
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '10px 16px',
        borderRadius: '999px',
        border: '1px solid rgba(255,255,255,0.2)',
        background: 'rgba(15, 118, 110, 0.9)',
        backdropFilter: 'blur(8px)',
        color: '#f0fdfa',
        fontSize: '0.8rem',
        fontWeight: 700,
        cursor: 'pointer',
        boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
        transition: 'transform 0.2s, box-shadow 0.2s',
      }}
      onMouseOver={e => {
        e.currentTarget.style.transform = 'scale(1.05)';
        e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.35)';
      }}
      onMouseOut={e => {
        e.currentTarget.style.transform = 'scale(1)';
        e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.25)';
      }}
    >
      <Eye size={16} /> Operatore Dashboard
    </button>
  );
}
