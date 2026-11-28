// ============================================================
// src/utils/calendar.js — Funzione pura di generazione calendario
// ============================================================

/**
 * Costruisce i giorni di un mese con stato di disponibilità
 * basato sulle prenotazioni.
 *
 * @param {number} year      Anno (es. 2026)
 * @param {number} month     Mese 0-based (0 = gennaio)
 * @param {Array}  bookings  Lista prenotazioni (da Firebase o localStorage)
 * @returns {Array<{ dayNum: number, dateStr: string, status: 'available'|'pending'|'occupied' }>}
 */
export function buildCalendarDays(year, month, bookings = []) {
  const totalDays = new Date(year, month + 1, 0).getDate();
  const days = [];

  for (let d = 1; d <= totalDays; d++) {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    const dateStr = `${year}-${mm}-${dd}`;

    // Find all bookings on this date
    const bookingsOnDay = bookings.filter((b) => {
      if (b.isRange && b.endDate) {
        return dateStr >= b.date && dateStr <= b.endDate;
      }
      return b.date === dateStr;
    });

    const confirmedBookings = bookingsOnDay.filter((b) => b.status === 'confirmed');
    const pendingBookings = bookingsOnDay.filter((b) => b.status === 'pending');

    const hasConfirmedFullDay = confirmedBookings.some((b) =>
      b.service.includes('Sitting') || b.service.includes('Wedding')
    );

    let status = 'available';
    if (hasConfirmedFullDay || confirmedBookings.length >= 3) {
      status = 'occupied'; // Red: Fully Booked / Boarding Active
    } else if (pendingBookings.length > 0 || confirmedBookings.length > 0) {
      status = 'pending';  // Yellow: appointments exist but slot space is available
    }

    days.push({ dayNum: d, dateStr, status });
  }

  return days;
}
