// ============================================================
// src/config/payments.js — Dettagli di pagamento WebDog
//
// I valori reali (IBAN, email PayPal, link Revolut) NON sono mai
// hardcoded in questo file: vengono letti dalle variabili
// d'ambiente VITE_PAYPAL_EMAIL, VITE_REVOLUT_LINK, VITE_IBAN
// (definite in .env per lo sviluppo e su Vercel per la produzione).
// Questo evita che finiscano nel bundle pubblico e nel repo.
// ============================================================

export const PAYMENT_CONFIG = {
  paypal: {
    label: 'PayPal',
    contactLabel: 'Email PayPal',
    value: import.meta.env.VITE_PAYPAL_EMAIL || '',
    type: 'email',
  },
  revolut: {
    label: 'Revolut',
    contactLabel: 'Link Revolut',
    url: import.meta.env.VITE_REVOLUT_LINK || '',
    displayValue: (import.meta.env.VITE_REVOLUT_LINK || '').replace(/^https?:\/\//, ''),
    type: 'link',
  },
  iban: {
    label: 'Bonifico (IBAN)',
    contactLabel: 'IBAN',
    value: import.meta.env.VITE_IBAN || '',
    type: 'iban',
  },
};

/** Restituisce i dettagli del metodo di pagamento selezionato (se presente). */
export function getPaymentMethodDetail(method) {
  const cfg = PAYMENT_CONFIG[method];
  // Se non è stato configurato il dato (es. fallback locale senza .env),
  // restituisce null e l'UI non mostra righe vuote.
  if (cfg && (cfg.type === 'link' ? !cfg.url : !cfg.value)) return null;
  return cfg;
}

/** Lista ordinata dei metodi di pagamento disponibili. */
export const PAYMENT_METHODS = [
  { value: 'contanti', label: 'Contanti' },
  { value: 'paypal',   label: 'PayPal' },
  { value: 'revolut',  label: 'Revolut' },
  { value: 'iban',     label: 'Bonifico (IBAN)' },
];
