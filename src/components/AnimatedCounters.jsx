// src/components/AnimatedCounters.jsx
import React from 'react';

export default function AnimatedCounters({ reviews }) {
  const ref = React.useRef(null);
  const [started, setStarted] = React.useState(false);
  const [counts, setCounts] = React.useState({ comuni: 0, clienti: 0, stelle: 0, anni: 0 });

  const targets = {
    comuni: 58,
    clienti: 100,
    stelle: 5,
    anni: 3,
  };

  React.useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setStarted(true); },
      { threshold: 0.4 }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!started) return;
    const duration = 1800;
    const steps = 60;
    const interval = duration / steps;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      const progress = Math.min(step / steps, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCounts({
        comuni:  Math.round(targets.comuni  * ease),
        clienti: Math.round(targets.clienti * ease),
        stelle:  Math.round(targets.stelle  * ease * 10) / 10,
        anni:    Math.round(targets.anni    * ease),
      });
      if (step >= steps) clearInterval(timer);
    }, interval);
    return () => clearInterval(timer);
  }, [started]);

  const stats = [
    { value: counts.comuni,  suffix: '', label: 'Comuni Coperti',           icon: '📍', sub: 'Napoli e Provincia' },
    { value: counts.clienti, suffix: '+', label: 'Clienti Soddisfatti',     icon: '❤️', sub: '100% recensioni positive' },
    { value: counts.stelle,  suffix: '★', label: 'Valutazione Media',       icon: '⭐', sub: 'Su Google e Facebook' },
    { value: counts.anni,    suffix: '+', label: 'Anni di Esperienza',      icon: '🎓', sub: 'Certificato CSEN' },
  ];

  return (
    <div ref={ref} style={{
      background: 'linear-gradient(135deg, #042f2e 0%, #0c4a6e 100%)',
      padding: '48px 0',
    }}>
      <div className="container">
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '32px',
          textAlign: 'center',
        }}>
          {stats.map(({ value, suffix, label, icon, sub }) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '2rem' }}>{icon}</span>
              <div style={{ fontWeight: 900, fontSize: '2.8rem', color: '#2dd4bf', lineHeight: 1, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>
                {value}{suffix}
              </div>
              <p style={{ margin: 0, fontWeight: 700, color: '#f0fdfa', fontSize: '0.95rem' }}>{label}</p>
              <p style={{ margin: 0, color: '#5eead4', fontSize: '0.75rem' }}>{sub}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
