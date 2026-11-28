/**
 * useHcaptcha — hook di integrazione hCaptcha (gratuito, senza account obbligatorio)
 *
 * Abilitato SOLO se la variabile d'ambiente VITE_HCAPTCHA_SITEKEY è presente in .env:
 *  • con key  → renderizza il widget nel div con id `hcaptcha-<formKey>` e fornisce
 *                il token da allegare alla submit del form
 *  • senza key → `enabled` è false: nessun widget, nessun blocco (comportamento legacy)
 *
 * NOTA: la verifica del token lato server richiede la secret key di hCaptcha
 * (ad es. in una Cloud Function). L'integrazione client qui è il primo layer
 * anti-spam che sopravvive anche allo svuotamento di localStorage.
 */

import { useEffect, useState, useRef } from 'react';

export function useHcaptcha(formKey) {
  const sitekey = import.meta.env.VITE_HCAPTCHA_SITEKEY || '';
  const widgetRef = useRef(null);
  const [token, setToken] = useState('');

  useEffect(() => {
    if (!sitekey) return;
    let cancelled = false;

    const loadScript = () =>
      new Promise((resolve) => {
        if (window.hcaptcha) return resolve();
        const script = document.createElement('script');
        script.src = 'https://js.hcaptcha.com/1/api.js';
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        script.onerror = () => resolve(); // degrade gracefully
        document.head.appendChild(script);
      });

    loadScript().then(() => {
      if (cancelled || !window.hcaptcha) return;
      const containerId = `hcaptcha-${formKey}`;
      widgetRef.current = window.hcaptcha.render(containerId, {
        sitekey,
        theme: 'light',
        callback: (t) => setToken(t),
        'expired-callback': () => setToken(''),
        'onerror': () => setToken(''),
      });
    });

    return () => {
      cancelled = true;
      if (widgetRef.current && window.hcaptcha) {
        window.hcaptcha.remove(widgetRef.current);
        widgetRef.current = null;
      }
    };
  }, [sitekey, formKey]);

  const reset = () => {
    setToken('');
    if (widgetRef.current && window.hcaptcha) {
      window.hcaptcha.reset(widgetRef.current);
    }
  };

  return {
    enabled: Boolean(sitekey),
    token,
    hasToken: Boolean(token),
    reset,
  };
}
