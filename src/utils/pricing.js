// ============================================================
// src/utils/pricing.js — Tariffario unificato WebDog
//
// Fonte unica di verità per tutti i prezzi e il calcolo del totale.
// Aggiornare qui → si riflette automaticamente su frontend e admin.
// ============================================================

/** Prezzo base in euro per servizio (per singola giornata/sessione). */
export const SERVICE_PRICES = {
  // Walking
  'Dog Walking (30m)':        20,
  'Dog Walking (60m)':        35,
  // Storic / compatibilità
  'Passeggiata Cinofila (30m)': 15,
  'Passeggiata Cinofila (60m)': 25,
  // Sitting pressso il Sitter
  'Dog Sitting Diurno (Sitter)':    25,
  'Dog Sitting Pensione (Sitter)':  35,
  // Sitting a domicilio
  'Dog Sitting Diurno (Domicilio)': 40,
  'Dog Sitting Pensione':           50,
  // Storic compatibilità
  'Dog Sitting Diurno':   20,
  'Dog Sitting Notturno': 35,
  // Navetta & Formazione
  'Servizio Navetta':             15,
  'Educazione Base':              30,
  'Consulenza Pre-Adozione':      25,
  // Eventi
  'Wedding Dog Sitter':          150,
};

const DEFAULT_PRICE = 20;

/** Restituisce il prezzo base (giornaliero/sessione) di un servizio. */
export function getServicePrice(serviceName) {
  return SERVICE_PRICES[serviceName] ?? DEFAULT_PRICE;
}

/**
 * Calcola il totale prenotazione:
 *  • Single day / single session → prezzo base
 *  • Range date → prezzo base × numero di giorni
 */
export function calculateBookingTotal(serviceName, startDateStr, endDateStr) {
  const basePrice = getServicePrice(serviceName);
  if (!startDateStr || !endDateStr || startDateStr === endDateStr) {
    return basePrice;
  }
  const diffTime = Math.abs(new Date(endDateStr) - new Date(startDateStr));
  const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  return basePrice * days;
}
