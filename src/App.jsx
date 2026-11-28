import { useState, useEffect } from 'react';
import { useRealtimeBookings } from './hooks/useRealtimeBookings';
import { useRealtimeGallery } from './hooks/useRealtimeGallery';
import { useRealtimeReviews } from './hooks/useRealtimeReviews';
import { useRateLimit } from './hooks/useRateLimit';
import { validatePhone, validateEmail, validateRequired } from './utils/validation';
import { sendViaEmailJS } from './utils/email';
import { calculateBookingTotal, getServicePrice } from './utils/pricing';
import { buildCalendarDays } from './utils/calendar';
import AdminPortal from './components/AdminPortal';
import NotificationToast from './components/NotificationToast';
import NavBar from './components/sections/NavBar';
import ServicesSection from './components/sections/ServicesSection';
import FaqSection from './components/sections/FaqSection';
import ZoneSection from './components/sections/ZoneSection';
import FooterSection from './components/sections/FooterSection';
import HeroSection from './components/sections/HeroSection';
import AboutSection from './components/sections/AboutSection';
import GallerySection from './components/sections/GallerySection';
import BookingSection from './components/sections/BookingSection';
import ReviewsSection from './components/sections/ReviewsSection';
import ContactSection from './components/sections/ContactSection';
import CookieBanner from './components/CookieBanner';
import EmailModal from './components/EmailModal';
import AnimatedCounters from './components/AnimatedCounters';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, FIREBASE_CONFIGURED } from './firebase';

// Default seeded reviews
const defaultReviews = [
  {
    id: 1,
    name: 'Alessandro Neri',
    dogName: 'Thor',
    dogBreed: 'Golden Retriever',
    rating: 5,
    comment: 'Professionalità e attenzione eccezionali. Il mio cane Thor si è trovato benissimo durante le passeggiate educative.',
    date: '2026-05-28'
  },
  {
    id: 2,
    name: 'Sofia Galli',
    dogName: 'Luna',
    dogBreed: 'Border Collie',
    rating: 5,
    comment: 'Il servizio navetta per andare dal toelettatore è stato utilissimo e l\'educazione base ha dato ottimi risultati in pochissime sessioni!',
    date: '2026-05-15'
  },
  {
    id: 3,
    name: 'Chiara Vanni',
    dogName: 'Oliver',
    dogBreed: 'French Bulldog',
    rating: 4,
    comment: 'Ottima esperienza di Dog Sitting Diurno. Oliver è tornato a casa rilassato, felice e stanco al punto giusto!',
    date: '2026-04-20'
  }
];

// No default bookings — real appointments come from Firebase Realtime Database.
// An empty array prevents the auto-seed logic from polluting a fresh database.
const defaultBookings = [];

const defaultGalleryImages = [];

export default function App() {
  // Main Navigation View: 'client' or 'admin'
  // Starts as 'client'. Auto-switches to 'admin' if Firebase detects an
  // active authenticated session (e.g. after page refresh while logged in).
  const [viewMode, setViewMode] = useState('client');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // ── Restore admin session on refresh ─────────────────────
  // If the user was already authenticated (Firebase session persisted in
  // the browser), jump straight to the admin panel instead of the homepage.
  useEffect(() => {
    if (!FIREBASE_CONFIGURED || !auth) return;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setViewMode('admin');
      }
    });
    // Unsubscribe immediately — we only need the first emission at mount.
    return () => unsubscribe();
  }, []);

  // Clear stale admin view flag and any demo-data left in localStorage
  // from before Firebase was configured (one-time migration).
  useEffect(() => {
    localStorage.removeItem('webdog_view');
    // Remove demo bookings that were seeded before Firebase was connected.
    // We detect them by their hardcoded IDs (b1, b2, b3).
    const demoIds = new Set(['b1', 'b2', 'b3']);
    const saved = localStorage.getItem('webdog_bookings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const cleaned = parsed.filter((b) => !demoIds.has(b.id));
        if (cleaned.length !== parsed.length) {
          localStorage.setItem('webdog_bookings', JSON.stringify(cleaned));
        }
      } catch {
        localStorage.removeItem('webdog_bookings');
      }
    }
  }, []);

  // Bookings — Firebase Realtime Database with localStorage fallback
  const { bookings, addBooking, updateBooking, deleteBookingById, syncStatus } = useRealtimeBookings(defaultBookings);

  // Gallery — Firebase Realtime Database with localStorage fallback
  const {
    galleryImages,
    addGalleryImage,
    updateGalleryImage,
    deleteGalleryImageById,
    gallerySyncStatus
  } = useRealtimeGallery(defaultGalleryImages);

  // Rate limiting — protegge i form da invii multipli / spam
  const bookingRateLimit = useRateLimit('booking', { maxPerWindow: 3, windowMs: 15 * 60 * 1000, cooldownMs: 60 * 1000 });
  const contactRateLimit = useRateLimit('contact', { maxPerWindow: 5, windowMs: 15 * 60 * 1000, cooldownMs: 30 * 1000 });

  // Reviews — Firebase Realtime Database con fallback localStorage
  // (stessa architettura di useRealtimeBookings / useRealtimeGallery)
  const {
    reviews,
    addReview,
  } = useRealtimeReviews(defaultReviews);

  const [toasts, setToasts] = useState([]);

  // Gallery Lightbox state
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [activeGalleryFilter, setActiveGalleryFilter] = useState('Tutti');

  // "Chi Sono" active profile tab — gestito internamente da AboutSection
  // Booking Form State
  const [bookingForm, setBookingForm] = useState({
    firstName: '',
    lastName: '',
    phonePrefix: '+39',
    phone: '',
    email: '',
    dogName: '',
    dogBreed: '',
    dogAge: '',
    service: 'Dog Walking (30m)',
    date: '',
    endDate: '',
    isRange: false,
    time: '10:00',
    notes: '',
    gdpr: false,
    paymentMethod: 'contanti', // 'contanti', 'paypal', 'revolut', 'iban'
  });

  // Contact Form State
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    phonePrefix: '+39',
    phone: '',
    message: ''
  });

  // Email/Message Modal state
  const [emailModalData, setEmailModalData] = useState(null);

  // Notification Logs State
  const [notificationLogs, setNotificationLogs] = useState(() => {
    const saved = localStorage.getItem('webdog_notification_logs');
    return saved ? JSON.parse(saved) : [
      { title: 'Conferma Prenotazione Inviata', details: 'A: marco.rossi@gmail.com - Servizio: Dog Sitting - Stato: Successo', time: '5 minuti fa', chan: 'Email' },
      { title: 'Nuovo Messaggio Contatto', details: 'A: emanuelebarese@gmail.com - Da: alessandro.n@example.com - Stato: Successo', time: '12 minuti fa', chan: 'Email' },
      { title: 'Modifica Appuntamento Spedito', details: 'A: giulia.b@domain.com - Data: 12/06 - Stato: Letto', time: '1 ora fa', chan: 'Email' },
      { title: 'Promemoria Appuntamento (24h pre)', details: 'A: lorenzo.v@test.it - Stato: Eseguito', time: 'Ieri, 18:30', chan: 'Telegram Bot' }
    ];
  });

  const addNotificationLog = (title, details, chan = 'Email') => {
    const newLog = {
      title,
      details,
      time: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + ' (Oggi)',
      chan
    };
    setNotificationLogs((prev) => {
      const updated = [newLog, ...prev.slice(0, 19)];
      localStorage.setItem('webdog_notification_logs', JSON.stringify(updated));
      return updated;
    });
  };

  // Client Review Form State
  const [reviewForm, setReviewForm] = useState({
    name: '',
    dogName: '',
    dogBreed: '',
    rating: 5,
    comment: '',
    photo: null
  });

  // Auto-Save reviews handled inside useRealtimeReviews hook
  // (Firebase in primo piano, fallback localStorage per la modalità local)

  // Handle keyboard ESC close for mobile menu
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    if (mobileMenuOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  // Toast helper function
  const triggerToast = (title, message, type = 'success', channel = 'Email') => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, title, message, type, channel }]);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  /**
   * Silent fire-and-forget EmailJS send via unified utils/email.js.
   * Used at form submission so mobile users always trigger the admin notification.
   */
  const sendEmailJSSilent = async (emailData) => {
    try {
      const result = await sendViaEmailJS({
        to_name:      emailData.toName || 'Admin WebDog',
        to_email:     import.meta.env.VITE_ADMIN_EMAIL || '',
        reply_to:     emailData.clientEmail || emailData.toEmail,
        subject:      emailData.subject,
        message:      emailData.bodyText,
        message_html: emailData.bodyHtml,
      });
      if (!result.ok) return; // silent fail — user already sees the success message

      const adminEmail = import.meta.env.VITE_ADMIN_EMAIL || '';
      addNotificationLog(
        emailData.subject,
        `A: ${adminEmail} (da: ${emailData.toEmail}) - Metodo: EmailJS Auto - Stato: Successo`,
        'Email'
      );
      triggerToast('📧 Notifica Inviata', `Email di riepilogo inviata automaticamente a ${adminEmail}.`, 'success', 'EmailJS');
    } catch {
      // Silent fail — user already sees the booking success message
    }
  };

  // Pre-select service and scroll down
  const handleServiceSelect = (serviceName) => {
    setBookingForm((prev) => ({ ...prev, service: serviceName }));
    triggerToast(
      'Servizio Selezionato',
      `Hai scelto: ${serviceName}. Completa il modulo sottostante.`,
      'info',
      'Sito Web'
    );
    const element = document.getElementById('prenotazioni');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Form Booking handler
  const handleBookingSubmit = (e) => {
    e.preventDefault();

    // ── Anti-spam: rate limiting ──────────────────────────────
    if (!bookingRateLimit.canSubmit) {
      const msg = bookingRateLimit.attemptsLeft === 0
        ? `Hai raggiunto il limite di prenotazioni. Riprova tra ${bookingRateLimit.remainingSeconds}s.`
        : `Attendi ${bookingRateLimit.remainingSeconds}s prima di inviare un'altra prenotazione.`;
      triggerToast('Troppe Richieste', msg, 'error', 'Anti-Spam');
      return;
    }

    // ── Validazione campi ─────────────────────────────────────
    const fullPhone = `${bookingForm.phonePrefix || '+39'} ${bookingForm.phone}`;
    const phoneCheck = validatePhone(fullPhone);
    if (!phoneCheck.valid) {
      triggerToast('Numero non valido', phoneCheck.message, 'error', 'Validazione');
      return;
    }
    const emailCheck = validateEmail(bookingForm.email);
    if (!emailCheck.valid) {
      triggerToast('Email non valida', emailCheck.message, 'error', 'Validazione');
      return;
    }
    const nameCheck = validateRequired(bookingForm.firstName, 'Il nome', 2);
    if (!nameCheck.valid) {
      triggerToast('Nome mancante', nameCheck.message, 'error', 'Validazione');
      return;
    }
    const dogCheck = validateRequired(bookingForm.dogName, 'Il nome del cane', 2);
    if (!dogCheck.valid) {
      triggerToast('Nome cane mancante', dogCheck.message, 'error', 'Validazione');
      return;
    }

    if (!bookingForm.gdpr) {
      triggerToast('Errore Privacy', 'Devi accettare l\'informativa privacy GDPR.', 'error', 'System');
      return;
    }
    if (!bookingForm.date) {
      triggerToast('Seleziona Data', 'Fai click su un giorno verde disponibile nel calendario.', 'warning', 'Calendario');
      return;
    }
    if (bookingForm.isRange && !bookingForm.endDate) {
      triggerToast('Seleziona Data Fine', 'Seleziona la data di fine nel calendario per completare il periodo.', 'warning', 'Calendario');
      return;
    }

    // Registra l'invio per il rate limiter
    bookingRateLimit.recordSubmit();

    const newBooking = {
      id: 'b_' + Date.now(),
      ...bookingForm,
      status: 'pending'
    };
    // ✅ Firebase real-time sync — appears on admin panel on any device instantly
    addBooking(newBooking);

    // Dynamic date formatted string
    const dateFormatted = bookingForm.isRange && bookingForm.endDate
      ? `dal ${new Date(bookingForm.date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })} al ${new Date(bookingForm.endDate).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}`
      : new Date(bookingForm.date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

    // Define the email data (used both for silent send and modal)
    const emailData = {
      type: 'booking',
      toEmail: bookingForm.email,
      toName: `${bookingForm.firstName} ${bookingForm.lastName}`,
      subject: `Conferma Prenotazione WebDog - ${bookingForm.service}`,
      clientEmail: bookingForm.email,
      bodyText: `Gentile ${bookingForm.firstName} ${bookingForm.lastName},

Grazie per aver effettuato una prenotazione con WebDog! Di seguito trovi i dettagli della tua richiesta di appuntamento in attesa di approvazione:

🐾 DETTAGLI CLIENTE:
Nome: ${bookingForm.firstName} ${bookingForm.lastName}
Telefono: ${fullPhone}
Email: ${bookingForm.email}

🐶 DETTAGLI CANE:
Nome Cane: ${bookingForm.dogName}
Razza: ${bookingForm.dogBreed}
Età: ${bookingForm.dogAge}

📅 DETTAGLI APPUNTAMENTO:
Servizio: ${bookingForm.service}
Data: ${dateFormatted}
Orario: ${bookingForm.time}
Prezzo stimato: €${selectedDetails.price}
Pagamento selezionato: ${bookingForm.paymentMethod.toUpperCase()}
Note speciali: ${bookingForm.notes || 'Nessuna'}

Ti ricontatteremo a breve per confermare la disponibilità definitiva dello slot temporale.

Cordiali saluti,
Staff WebDog
Napoli e Provincia
emanuelebarese@gmail.com`,
      bodyHtml: `<!DOCTYPE html>
<html lang="it">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#f4f7f6;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f7f6;padding:40px 10px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,0.06);">
        
        <!-- HEADER -->
        <tr>
          <td style="background-color:#0f766e;background-image:linear-gradient(135deg, #0f766e 0%, #14b8a6 60%, #2dd4bf 100%);padding:40px 30px;text-align:center;">
            <div style="font-size:36px;margin-bottom:12px;background:rgba(255,255,255,0.1);display:inline-block;padding:12px 14px;border-radius:50%;">🐾</div>
            <h1 style="margin:0;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.5px;">WebDog</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.8);font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">Conferma Prenotazione</p>
          </td>
        </tr>

        <!-- GREETING & STATUS -->
        <tr>
          <td style="padding:35px 35px 0;">
            <h2 style="margin:0 0 10px;color:#0f172a;font-size:20px;font-weight:700;">Ciao ${bookingForm.firstName}! 👋</h2>
            <p style="margin:0 0 25px;color:#475569;font-size:15px;line-height:1.6;">
              Abbiamo ricevuto la tua richiesta per <strong style="color:#0f766e;">${bookingForm.dogName}</strong>.<br/>Il nostro team la sta esaminando.
            </p>
            
            <div style="background-color:#fef9c3;border-left:4px solid #eab308;padding:16px 20px;border-radius:0 8px 8px 0;margin-bottom:30px;">
              <h3 style="margin:0 0 4px;color:#854d0e;font-size:14px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">⏳ In attesa di conferma</h3>
              <p style="margin:0;color:#a16207;font-size:13px;">Ti contatteremo entro 24h per confermare lo slot temporale.</p>
            </div>
          </td>
        </tr>

        <!-- DETAILS SECTIONS -->
        <tr>
          <td style="padding:0 35px;">
            <!-- CLIENT DETAILS -->
            <div style="margin-bottom:25px;">
              <h3 style="margin:0 0 12px;color:#94a3b8;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;">👤 Dettagli Cliente</h3>
              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;" width="40%">Nome completo</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${bookingForm.firstName} ${bookingForm.lastName}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Telefono</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${fullPhone}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Email</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${bookingForm.email}</td></tr>
              </table>
            </div>

            <!-- DOG DETAILS -->
            <div style="margin-bottom:25px;">
              <h3 style="margin:0 0 12px;color:#94a3b8;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;">🐶 Il tuo amico a 4 zampe</h3>
              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;" width="40%">Nome</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${bookingForm.dogName}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Razza</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${bookingForm.dogBreed}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Età</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${bookingForm.dogAge}</td></tr>
              </table>
            </div>

            <!-- BOOKING DETAILS -->
            <div style="margin-bottom:30px;">
              <h3 style="margin:0 0 12px;color:#94a3b8;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;">📅 Dettagli Appuntamento</h3>
              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;" width="40%">Servizio</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${bookingForm.service}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Data</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${dateFormatted}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Orario</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${bookingForm.time}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Prezzo stimato</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">€${selectedDetails.price}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Pagamento</td><td align="right" style="padding:8px 0;color:#0f172a;font-weight:600;border-bottom:1px dashed #f1f5f9;">${bookingForm.paymentMethod.toUpperCase()}</td></tr>
                ${bookingForm.notes ? `<tr><td style="padding:8px 0;color:#64748b;border-bottom:1px dashed #f1f5f9;">Note</td><td align="right" style="padding:8px 0;color:#0f172a;font-style:italic;border-bottom:1px dashed #f1f5f9;">${bookingForm.notes}</td></tr>` : ''}
              </table>
            </div>
          </td>
        </tr>

        <!-- FOOTER -->
        <tr>
          <td style="background-color:#f8fafc;padding:35px 30px;text-align:center;border-top:1px solid #e2e8f0;">
            <p style="margin:0 0 16px;color:#334155;font-size:14px;font-weight:600;">Hai domande urgenti?</p>
            <div style="margin-bottom:25px;">
              <a href="https://wa.me/393467251989" style="display:inline-block;padding:12px 24px;background-color:#25D366;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;border-radius:8px;margin-right:8px;">💬 WhatsApp</a>
              <a href="mailto:emanuelebarese@gmail.com" style="display:inline-block;padding:12px 24px;background-color:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;border-radius:8px;">✉️ Inviaci un'email</a>
            </div>
            <p style="margin:0;color:#94a3b8;font-size:12px;">© 2026 WebDog · Napoli e Provincia</p>
            <p style="margin:6px 0 0;color:#cbd5e1;font-size:11px;">Questa è un'email generata automaticamente, ti preghiamo di non rispondere direttamente a questo indirizzo.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
      whatsappText: `Nuova Prenotazione WebDog!
Cliente: ${bookingForm.firstName} ${bookingForm.lastName}
Telefono: ${fullPhone}
Email: ${bookingForm.email}
Cane: ${bookingForm.dogName} (${bookingForm.dogBreed}, ${bookingForm.dogAge})
Servizio: ${bookingForm.service}
Data: ${dateFormatted} alle ${bookingForm.time}
Prezzo stimato: €${selectedDetails.price}
Pagamento: ${bookingForm.paymentMethod}
Note: ${bookingForm.notes || 'Nessuna nota'}`
    };

    // ✅ Silent background send — works on all devices (Android/iOS/Desktop)
    // NOTE: Do NOT open EmailModal automatically — it fires its own send via useEffect,
    // which would cause a duplicate email. The modal is only for manual retries from admin.
    sendEmailJSSilent(emailData);

    // Confirmation toast to the user
    triggerToast(
      '✅ Prenotazione Inviata!',
      `Grazie ${bookingForm.firstName}! La tua richiesta è stata registrata e la notifica è stata inviata al gestore.`,
      'success',
      'System'
    );

    // Operator alert toast
    setTimeout(() => {
      triggerToast(
        'Nuova Prenotazione Ricevuta',
        `Nuovo appuntamento da approvare: ${bookingForm.firstName} ${bookingForm.lastName} — ${bookingForm.dogName}.`,
        'warning',
        'EmailJS'
      );
    }, 2500);

    // Reset Form
    setBookingForm({
      firstName: '',
      lastName: '',
      phonePrefix: '+39',
      phone: '',
      email: '',
      dogName: '',
      dogBreed: '',
      dogAge: '',
      service: 'Dog Walking (30m)',
      date: '',
      endDate: '',
      isRange: false,
      time: '10:00',
      notes: '',
      gdpr: false,
      paymentMethod: 'contanti'
    });
  };

  const handleReviewPhotoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReviewForm((prev) => ({ ...prev, photo: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  // Review Submit handler
  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!reviewForm.name || !reviewForm.comment) {
      triggerToast('Errore Recensione', 'Inserisci il tuo nome ed il commento.', 'error', 'System');
      return;
    }

    const newReview = {
      id: Date.now(),
      ...reviewForm,
      date: new Date().toISOString().split('T')[0]
    };

    // Recensione pubblicata — Firebase sync (o localStorage fallback) via hook
    addReview(newReview);
    triggerToast(
      'Recensione Pubblicata',
      'Grazie per il tuo feedback! La tua recensione è visibile online.',
      'success',
      'Sito Web'
    );

    // Alert operator of review
    setTimeout(() => {
      triggerToast(
        'Nuova Recensione Ricevuta',
        `Il cliente ${reviewForm.name} ha valutato il servizio con ${reviewForm.rating} stelle!`,
        'info',
        'Telegram Bot'
      );
    }, 2000);

    // ✅ Silent email alert to admin
    const adminEmailData = {
      type: 'review',
      toEmail: 'admin@webdog.it', // Fictional fallback, adminEmail handles from .env
      toName: 'Admin WebDog',
      subject: `Nuova Recensione WebDog - ${reviewForm.name}`,
      clientEmail: 'emanuelebarese@gmail.com',
      bodyText: `Nuova recensione ricevuta!\n\nCliente: ${reviewForm.name}\nCane: ${reviewForm.dogName} (${reviewForm.dogBreed})\nValutazione: ${reviewForm.rating}/5\n\nCommento:\n"${reviewForm.comment}"`,
      bodyHtml: `<h3>Nuova Recensione Ricevuta!</h3><p><b>Cliente:</b> ${reviewForm.name}</p><p><b>Cane:</b> ${reviewForm.dogName} (${reviewForm.dogBreed})</p><p><b>Valutazione:</b> ${reviewForm.rating}/5 stelle</p><p><b>Commento:</b><br/>"${reviewForm.comment}"</p>`
    };
    sendEmailJSSilent(adminEmailData);

    setReviewForm({
      name: '',
      dogName: '',
      dogBreed: '',
      rating: 5,
      comment: '',
      photo: null
    });
  };

  // Download PDF certificate simulation
  const simulateCertificateDownload = (certName) => {
    triggerToast(
      'Download Attestato',
      `Preparazione file: ${certName}.pdf...`,
      'info',
      'Download Manager'
    );
    setTimeout(() => {
      triggerToast(
        'Download Completato',
        `Il certificato "${certName}" (PDF, 420KB) è stato salvato nei tuoi download.`,
        'success',
        'System'
      );
    }, 1800);
  };

  // Quick message contact submit
  const handleContactSubmit = (e) => {
    e.preventDefault();

    // ── Anti-spam: rate limiting ──────────────────────────────
    if (!contactRateLimit.canSubmit) {
      const msg = contactRateLimit.attemptsLeft === 0
        ? `Hai raggiunto il limite di messaggi. Riprova tra ${contactRateLimit.remainingSeconds}s.`
        : `Attendi ${contactRateLimit.remainingSeconds}s prima di inviare un altro messaggio.`;
      triggerToast('Troppe Richieste', msg, 'error', 'Anti-Spam');
      return;
    }

    // ── Validazione campi ─────────────────────────────────────
    const nameCheck = validateRequired(contactForm.name, 'Il nome', 2);
    if (!nameCheck.valid) {
      triggerToast('Nome mancante', nameCheck.message, 'error', 'Validazione');
      return;
    }
    const emailCheck = validateEmail(contactForm.email);
    if (!emailCheck.valid) {
      triggerToast('Email non valida', emailCheck.message, 'error', 'Validazione');
      return;
    }
    const contactFullPhone = `${contactForm.phonePrefix || '+39'} ${contactForm.phone}`;
    const phoneCheck = validatePhone(contactFullPhone);
    if (!phoneCheck.valid) {
      triggerToast('Numero non valido', phoneCheck.message, 'error', 'Validazione');
      return;
    }
    const msgCheck = validateRequired(contactForm.message, 'Il messaggio', 10);
    if (!msgCheck.valid) {
      triggerToast('Messaggio troppo breve', msgCheck.message, 'error', 'Validazione');
      return;
    }

    // Registra l'invio per il rate limiter
    contactRateLimit.recordSubmit();

    // Define the email modal parameters
    const emailData = {
      type: 'contact',
      toEmail: contactForm.email,
      toName: contactForm.name,
      subject: `Richiesta Informazioni WebDog - ${contactForm.name}`,
      clientEmail: contactForm.email,
      bodyText: `Gentile ${contactForm.name},

Grazie per averci contattato tramite il Modulo Messaggi di WebDog. Abbiamo ricevuto la tua richiesta e un nostro operatore ti risponderà il prima possibile.

Di seguito un riepilogo del tuo messaggio:

👤 NOME & COGNOME:
${contactForm.name}

📧 INDIRIZZO EMAIL:
${contactForm.email}

📞 TELEFONO CELLULARE:
${contactFullPhone}

💬 IL TUO MESSAGGIO:
"${contactForm.message}"

Ti risponderemo via email o sul numero di cellulare fornito entro poche ore.

Cordiali saluti,
Staff WebDog
Napoli e Provincia
emanuelebarese@gmail.com`,
      bodyHtml: `<!DOCTYPE html>
<html lang="it">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0fdf4;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;padding:32px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- HEADER -->
        <tr>
          <td style="background:linear-gradient(135deg,#0f766e 0%,#14b8a6 60%,#2dd4bf 100%);padding:36px 32px;text-align:center;">
            <div style="font-size:48px;margin-bottom:8px;">🐾</div>
            <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:800;letter-spacing:-0.5px;">WebDog</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:14px;font-weight:500;">Educazione · Benessere · Cura del Tuo Cane</p>
            <div style="margin-top:16px;display:inline-block;background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.3);border-radius:20px;padding:6px 18px;">
              <span style="color:#ffffff;font-size:13px;font-weight:700;">✉️ MESSAGGIO RICEVUTO</span>
            </div>
          </td>
        </tr>

        <!-- GREETING -->
        <tr>
          <td style="padding:32px 32px 0;">
            <h2 style="margin:0 0 8px;color:#0f2d2a;font-size:22px;font-weight:700;">Ciao ${contactForm.name}! 👋</h2>
            <p style="margin:0;color:#475569;font-size:15px;line-height:1.6;">
              Grazie per averci scritto! Il tuo messaggio è stato ricevuto e il nostro team lo leggerà con tutta l'attenzione che merita. 🐕
            </p>
          </td>
        </tr>

        <!-- MESSAGE BOX -->
        <tr>
          <td style="padding:24px 32px 0;">
            <div style="background:#f8fafc;border-radius:12px;padding:20px;border-left:4px solid #0f766e;">
              <h3 style="margin:0 0 12px;color:#0f766e;font-size:14px;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;">💬 Il tuo messaggio</h3>
              <p style="margin:0;color:#334155;font-size:15px;line-height:1.7;font-style:italic;">"${contactForm.message}"</p>
            </div>
          </td>
        </tr>

        <!-- CONTACT DETAILS -->
        <tr>
          <td style="padding:16px 32px 0;">
            <div style="background:#eff6ff;border-radius:12px;padding:20px;border-left:4px solid #3b82f6;">
              <h3 style="margin:0 0 14px;color:#1d4ed8;font-size:14px;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;">👤 I Tuoi Contatti</h3>
              <table width="100%" cellpadding="4" cellspacing="0">
                <tr><td style="color:#64748b;font-size:13px;width:120px;">Nome</td><td style="color:#0f2d2a;font-size:14px;font-weight:600;">${contactForm.name}</td></tr>
                <tr><td style="color:#64748b;font-size:13px;">Email</td><td style="color:#0f2d2a;font-size:14px;font-weight:600;">${contactForm.email}</td></tr>
                <tr><td style="color:#64748b;font-size:13px;">Telefono</td><td style="color:#0f2d2a;font-size:14px;font-weight:600;">${contactFullPhone}</td></tr>
              </table>
            </div>
          </td>
        </tr>

        <!-- RESPONSE TIME -->
        <tr>
          <td style="padding:20px 32px 0;">
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 18px;text-align:center;">
              <span style="font-size:18px;">⚡</span>
              <strong style="color:#15803d;font-size:14px;display:block;margin:4px 0;">Ti rispondiamo entro poche ore</strong>
              <p style="margin:0;color:#4ade80;font-size:13px;">via Email o al numero di telefono fornito</p>
            </div>
          </td>
        </tr>

        <!-- CTA -->
        <tr>
          <td style="padding:28px 32px 0;text-align:center;">
            <p style="margin:0 0 12px;color:#475569;font-size:14px;">Non vedi l'ora? Scrivi direttamente!</p>
            <a href="https://wa.me/393467251989" style="display:inline-block;background:linear-gradient(135deg,#25D366,#128C7E);color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 28px;border-radius:8px;margin-right:8px;">💬 WhatsApp</a>
            <a href="mailto:emanuelebarese@gmail.com" style="display:inline-block;background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 28px;border-radius:8px;">📧 Email</a>
          </td>
        </tr>

        <!-- FOOTER -->
        <tr>
          <td style="padding:32px;text-align:center;border-top:1px solid #e2e8f0;margin-top:24px;">
            <p style="margin:0 0 4px;font-size:20px;">🐕</p>
            <p style="margin:0;color:#94a3b8;font-size:12px;">© 2026 WebDog · Napoli e Provincia · emanuelebarese@gmail.com</p>
            <p style="margin:4px 0 0;color:#cbd5e1;font-size:11px;">Questa email è stata generata automaticamente dal modulo messaggi del sito.</p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`,
      whatsappText: `Nuovo Messaggio da WebDog!
Nome: ${contactForm.name}
Telefono: ${contactFullPhone}
Email: ${contactForm.email}
Messaggio: ${contactForm.message}`
    };

    // ✅ FIX: Silent background send — works on Android/iOS without user interaction
    sendEmailJSSilent(emailData);

    // Show modal only on desktop as secondary option
    const isMobile = window.innerWidth <= 768;
    if (!isMobile) {
      setEmailModalData(emailData);
    }

    triggerToast('✅ Messaggio Inviato!', `Grazie ${contactForm.name}! Il tuo messaggio è stato consegnato al gestore WebDog.`, 'success', 'System');
    
    // Reset Form
    setContactForm({
      name: '',
      email: '',
      phonePrefix: '+39',
      phone: '',
      message: ''
    });
  };

  // Admin database controls — all mutations go through Firebase sync hook
  /**
   * PUNTO 7 — Notifica email automatica al CLIENTE quando l'operatore
   * conferma o annulla una prenotazione. Prima il toast diceva "notifica
   * inviata" ma nessun email partiva: ora usa sendEmailJSSilent con un
   * template dedicato "Aggiornamento Prenotazione".
   */
  const notifyClientStatusChange = (booking, newStatus) => {
    const dateFormatted = booking.isRange && booking.endDate
      ? `dal ${new Date(booking.date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })} al ${new Date(booking.endDate).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}`
      : new Date(booking.date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

    const isConfirmed = newStatus === 'confirmed';
    const statusTitle = isConfirmed ? 'Appuntamento Confermato' : 'Appuntamento Annullato';

    const bodyText = isConfirmed
      ? `Gentile ${booking.firstName},

Buona notizia: la tua prenotazione per ${booking.dogName} è stata CONFERMATA! 🐾

📅 Data: ${dateFormatted} alle ${booking.time}
🦮 Servizio: ${booking.service}

Ti aspettiamo con il tuo amico a quattro zampe. Se hai bisogno di qualsiasi modifica, rispondi a questa email o scrivici su WhatsApp.

Cordiali saluti,
Staff WebDog`
      : `Gentile ${booking.firstName},

ci dispiace: la prenotazione per ${booking.dogName} è stata annullata.

📅 Data: ${dateFormatted} alle ${booking.time}
🦮 Servizio: ${booking.service}

Se desideri riprenotare, ti invitiamo a consultare il calendario online. Eventuali importi già versati verranno rimborsati secondo le modalità concordate.

Cordiali saluti,
Staff WebDog`;

    sendEmailJSSilent({
      type: 'status',
      toEmail: booking.email,
      toName: `${booking.firstName} ${booking.lastName}`,
      clientEmail: booking.email,
      subject: `WebDog — ${statusTitle} (${booking.service})`,
      bodyText,
      bodyHtml: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0f172a">
        <h2 style="color:${isConfirmed ? '#0f766e' : '#b91c1c'}">${statusTitle}</h2>
        <p>${isConfirmed
          ? `La tua prenotazione per <strong>${booking.dogName}</strong> è stata confermata.`
          : `La prenotazione per <strong>${booking.dogName}</strong> è stata annullata.`}</p>
        <p><strong>Data:</strong> ${dateFormatted} alle ${booking.time}<br/>
           <strong>Servizio:</strong> ${booking.service}</p>
      </div>`,
      whatsappText: `WebDog ${statusTitle}\nCliente: ${booking.firstName} ${booking.lastName}\nCane: ${booking.dogName}\nServizio: ${booking.service}\nData: ${dateFormatted} alle ${booking.time}`,
    });

    // Riepilogo anche all'operatore (reply_to = email del cliente)
    addNotificationLog(
      `Status Update: ${statusTitle}`,
      `A: ${booking.email} - ${booking.service} ${dateFormatted} - Stato: ${newStatus}`,
      isConfirmed ? 'Email' : 'Email'
    );
  };

  const updateBookingStatus = (id, newStatus) => {
    updateBooking(id, { status: newStatus });
    const b = bookings.find((bk) => bk.id === id);
    if (b) {
      if (newStatus === 'confirmed') {
        notifyClientStatusChange(b, 'confirmed');
        triggerToast(
          'Appuntamento Confermato',
          `Email di conferma inviata al proprietario di ${b.dogName}.`,
          'success',
          'Email Server'
        );
      } else if (newStatus === 'cancelled') {
        notifyClientStatusChange(b, 'cancelled');
        triggerToast(
          'Slot Annullato',
          `Email di cancellazione/rimborso inviata al cliente ${b.firstName}.`,
          'error',
          'Email Server'
        );
      }
    }
  };

  const updateBookingDetails = (id, updatedFields) => {
    updateBooking(id, updatedFields);
    const b = bookings.find((bk) => bk.id === id);
    if (b) {
      const dateText = updatedFields.endDate 
        ? `dal ${updatedFields.date} al ${updatedFields.endDate}` 
        : `${updatedFields.date}`;
      triggerToast(
        'Appuntamento Spostato',
        `Nuovi dettagli inviati a ${b.firstName}: ${dateText} ore ${updatedFields.time}.`,
        'success',
        'WhatsApp API'
      );
    }
  };

  const deleteBooking = (id) => {
    deleteBookingById(id);
    triggerToast(
      'Prenotazione Rimossa',
      'La prenotazione è stata eliminata definitivamente dall\'archivio storico.',
      'warning',
      'System Database'
    );
  };

  // ── Calendario navigation helpers (PUNTO 5) ──────────────────────────
  // Stato del mese/anno visualizzati nel calendario — partono dal mese corrente
  const initialNow = new Date();
  const [calYear, setCalYear] = useState(initialNow.getFullYear());
  const [calMonth, setCalMonth] = useState(initialNow.getMonth());

  const prevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); }
    else setCalMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); }
    else setCalMonth((m) => m + 1);
  };

  const changeCalendarYear = (newYear) => {
    setCalYear(Number(newYear));
  };

  const addGalleryImageWithToast = async (newImage) => {
    await addGalleryImage(newImage);
    triggerToast(
      'Foto Aggiunta',
      'La nuova immagine è stata inserita con successo nella galleria.',
      'success',
      'Galleria'
    );
  };

  const updateGalleryImageWithToast = async (id, changes) => {
    await updateGalleryImage(id, changes);
    triggerToast(
      'Foto Aggiornata',
      'I dettagli della foto sono stati salvati.',
      'success',
      'Galleria'
    );
  };

  const deleteGalleryImageWithToast = async (id) => {
    await deleteGalleryImageById(id);
    triggerToast(
      'Foto Rimossa',
      'L\'immagine è stata eliminata dalla galleria.',
      'warning',
      'Galleria'
    );
  };

  const getDaysCount = (startDateStr, endDateStr) => {
    if (!startDateStr || !endDateStr) return 1;
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays;
  };

  // Price & Duration calculator for Form visual preview — prezzi da pricing.js (fonte unica)
  const SERVICE_DURATION_LABELS = {
    'Dog Sitting Diurno (Sitter)': 'Mezza Giornata',
    'Dog Sitting Pensione (Sitter)': '24 ore con pernottamento',
    'Dog Sitting Diurno (Domicilio)': 'Mezza/Giornata Intera',
    'Dog Sitting Pensione': '24 ore con pernottamento',
    'Dog Walking (30m)': '30 minuti',
    'Dog Walking (60m)': '60 minuti',
    'Servizio Navetta': 'Trasporto A/R',
    'Educazione Base': '1 Sessione (60m)',
    'Consulenza Pre-Adozione': '1 Sessione (45m)',
    'Wedding Dog Sitter': 'Evento',
  };

  const getSelectedServiceDetails = () => {
    const basePrice = getServicePrice(bookingForm.service);
    const duration = SERVICE_DURATION_LABELS[bookingForm.service] || 'Da concordare';

    if (bookingForm.isRange && bookingForm.date && bookingForm.endDate) {
      const days = getDaysCount(bookingForm.date, bookingForm.endDate);
      return {
        price: calculateBookingTotal(bookingForm.service, bookingForm.date, bookingForm.endDate),
        duration: `${duration} (${days} giorni)`
      };
    }

    return { price: basePrice, duration };
  };

  const selectedDetails = getSelectedServiceDetails();

  // Dynamic calendar — driven by calYear/calMonth state (navigation working)
  const calMonthName = new Date(calYear, calMonth).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  const calMonthNameCapitalized = calMonthName.charAt(0).toUpperCase() + calMonthName.slice(1);

  // Stringa di oggi YYYY-MM-DD per i confronti cross-mese (frecce < >)
  const todayStr = (() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  })();
  const todayDate = Number(todayStr.slice(-2));

  const calendarDays = buildCalendarDays(calYear, calMonth, bookings);

  const handleCalendarDayClick = (day) => {
    // Confronto cross-mese: data cliccata (YYYY-MM-DD) vs oggi
    if (day.dateStr < todayStr) {
      triggerToast(
        'Data Passata',
        'Non è possibile effettuare prenotazioni retrodatate (prima di oggi).',
        'error',
        'Calendario'
      );
      return;
    }

    // Dynamic Availability Check based on current selection in the form
    const bookingsOnDay = bookings.filter((b) => {
      if (b.isRange && b.endDate) {
        return day.dateStr >= b.date && day.dateStr <= b.endDate;
      }
      return b.date === day.dateStr;
    });
    
    const confirmedBookings = bookingsOnDay.filter(b => b.status === 'confirmed');
    const hasConfirmedFullDay = confirmedBookings.some(b => 
      b.service.includes('Sitting') || b.service.includes('Wedding')
    );

    const isRequestedFullDay = bookingForm.service.includes('Sitting') || bookingForm.service.includes('Wedding');

    if (hasConfirmedFullDay) {
      triggerToast(
        'Giorno Occupato',
        'In questa data è già attivo un servizio di soggiorno/pensione a giornata intera. Scegli un altro giorno.',
        'error',
        'Calendario'
      );
      return;
    }

    if (isRequestedFullDay && confirmedBookings.length > 0) {
      triggerToast(
        'Giorno Occupato',
        'Non è possibile prenotare un soggiorno/pensione quando ci sono altri appuntamenti confermati in questo giorno.',
        'error',
        'Calendario'
      );
      return;
    }

    if (confirmedBookings.length >= 10) {
      triggerToast(
        'Limite Raggiunto',
        'L\'operatore ha raggiunto il limite massimo di 10 appuntamenti per questo giorno.',
        'error',
        'Calendario'
      );
      return;
    }

    if (bookingForm.isRange) {
      // If we don't have start date or already have both start and end: set start date
      if (!bookingForm.date || (bookingForm.date && bookingForm.endDate)) {
        setBookingForm((prev) => ({ ...prev, date: day.dateStr, endDate: '' }));
        triggerToast(
          'Data Inizio Selezionata',
          `Data inizio impostata al ${day.dayNum} ${calMonthNameCapitalized}. Ora seleziona la data di fine.`,
          'info',
          'Calendario'
        );
      } else {
        // We have start date but no end date
        if (day.dateStr < bookingForm.date) {
          // If clicked date is before start date, make it the new start date
          setBookingForm((prev) => ({ ...prev, date: day.dateStr, endDate: '' }));
          triggerToast(
            'Data Inizio Selezionata',
            `Nuova data inizio impostata al ${day.dayNum} ${calMonthNameCapitalized}. Ora seleziona la data di fine.`,
            'info',
            'Calendario'
          );
        } else {
          // Check if there are occupied days between start and end
          const start = new Date(bookingForm.date);
          const end = new Date(day.dateStr);
          let blockReason = null;
          
          for (let dDate = new Date(start); dDate <= end; dDate.setDate(dDate.getDate() + 1)) {
            const y = dDate.getFullYear();
            const m = String(dDate.getMonth() + 1).padStart(2, '0');
            const dateD = String(dDate.getDate()).padStart(2, '0');
            const dateStr = `${y}-${m}-${dateD}`;
            
            const bookingsOnDate = bookings.filter(b => {
              if (b.status !== 'confirmed') return false;
              if (b.isRange && b.endDate) {
                return dateStr >= b.date && dateStr <= b.endDate;
              }
              return b.date === dateStr;
            });

            const hasConfirmedFullDayOnDate = bookingsOnDate.some(b => 
              b.service.includes('Sitting') || b.service.includes('Wedding')
            );
            
            if (hasConfirmedFullDayOnDate) {
              blockReason = `Il giorno ${dDate.getDate()} è occupato da un servizio a giornata intera.`;
              break;
            }
            if (isRequestedFullDay && bookingsOnDate.length > 0) {
              blockReason = `Il giorno ${dDate.getDate()} ha già appuntamenti e non può accettare soggiorni a giornata intera.`;
              break;
            }
            if (bookingsOnDate.length >= 10) {
              blockReason = `Il giorno ${dDate.getDate()} ha raggiunto il limite massimo di appuntamenti.`;
              break;
            }
          }

          if (blockReason) {
            triggerToast(
              'Intervallo Non Disponibile',
              blockReason,
              'error',
              'Calendario'
            );
            return;
          }

          setBookingForm((prev) => ({ ...prev, endDate: day.dateStr }));
          const startDayNum = new Date(bookingForm.date).getDate();
          triggerToast(
            'Intervallo Selezionato',
            `Hai scelto dal ${startDayNum} al ${day.dayNum} ${calMonthNameCapitalized}.`,
            'success',
            'Calendario'
          );
        }
      }
    } else {
      // Single date selection
      setBookingForm((prev) => ({ ...prev, date: day.dateStr, endDate: '', isRange: false }));
      triggerToast(
        'Data Selezionata',
        `Hai scelto il ${day.dayNum} ${calMonthNameCapitalized} per il tuo appuntamento.`,
        'success',
        'Calendario'
      );
    }
  };

  const averageStars = (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1);

  // Gallery slideshow actions
  // Gallery lightbox navigation
  const openLightbox = (index) => {
    setLightboxIndex(index);
  };

  const navigateLightbox = (direction) => {
    const filtered = activeGalleryFilter === 'Tutti'
      ? galleryImages
      : galleryImages.filter(img => img.category === activeGalleryFilter);
    setLightboxIndex((prevIndex) => {
      if (prevIndex === null) return null;
      let newIdx = prevIndex + direction;
      if (newIdx < 0) newIdx = filtered.length - 1;
      if (newIdx >= filtered.length) newIdx = 0;
      return newIdx;
    });
  };

  // Toggle view layout to Admin
  if (viewMode === 'admin') {
    return (
      <>
        <AdminPortal
          bookings={bookings}
          updateBookingStatus={updateBookingStatus}
          updateBookingDetails={updateBookingDetails}
          deleteBooking={deleteBooking}
          reviews={reviews}
          triggerToast={triggerToast}
          notificationLogs={notificationLogs}
          setNotificationLogs={setNotificationLogs}
          syncStatus={syncStatus}
          galleryImages={galleryImages}
          addGalleryImage={addGalleryImageWithToast}
          updateGalleryImage={updateGalleryImageWithToast}
          deleteGalleryImage={deleteGalleryImageWithToast}
          gallerySyncStatus={gallerySyncStatus}
          onClose={() => setViewMode('client')}
        />
        <NotificationToast toasts={toasts} removeToast={removeToast} />
      </>
    );
  }

  return (
    <div>
      {/* -------------------- HEADER / NAVBAR -------------------- */}
      <NavBar
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onAdminClick={() => setViewMode('admin')}
      />


      {/* -------------------- HERO SECTION -------------------- */}
      <HeroSection reviewsCount={reviews.length} bookingsCount={bookings.length} />

      {/* -------------------- COUNTER STATS -------------------- */}
      <AnimatedCounters reviews={reviews} />

      {/* -------------------- SEZIONE VANTAGGI -------------------- */}

      <section style={{ padding: '60px 0', background: 'white' }}>
        <div className="container">
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '24px'
          }}>
            {/* Card 1: Professionalità */}
            <div className="glass-card" style={{ padding: '32px', textAlign: 'center', border: '1px solid rgba(15, 118, 110, 0.08)' }}>
              <div style={{
                fontSize: '2.5rem',
                background: '#f0fdfa',
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 20px auto'
              }}>🐶</div>
              <h4 style={{ fontWeight: 800, fontSize: '1.15rem', color: '#042f2e', marginBottom: '12px' }}>
                Esperienza e Professionalità
              </h4>
              <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Competenze certificate per comprendere i bisogni etologici del tuo cane e migliorarne la relazione con te.
              </p>
            </div>

            {/* Card 2: Navetta */}
            <div className="glass-card" style={{ padding: '32px', textAlign: 'center', border: '1px solid rgba(15, 118, 110, 0.08)' }}>
              <div style={{
                fontSize: '2.5rem',
                background: '#e0f2fe',
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 20px auto'
              }}>🚗</div>
              <h4 style={{ fontWeight: 800, fontSize: '1.15rem', color: '#042f2e', marginBottom: '12px' }}>
                Servizio Navetta
              </h4>
              <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Trasporto in sicurezza presso veterinario, toelettatura o centro cinofilo con mezzo attrezzato e omologato.
              </p>
            </div>

            {/* Card 3: Assistenza Domicilio */}
            <div className="glass-card" style={{ padding: '32px', textAlign: 'center', border: '1px solid rgba(15, 118, 110, 0.08)' }}>
              <div style={{
                fontSize: '2.5rem',
                background: '#fef3c7',
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 20px auto'
              }}>🏡</div>
              <h4 style={{ fontWeight: 800, fontSize: '1.15rem', color: '#042f2e', marginBottom: '12px' }}>
                Assistenza a Domicilio
              </h4>
              <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Il cane rimane nel suo habitat domestico, riducendo lo stress e mantenendo inalterate le sue abitudini.
              </p>
            </div>

            {/* Card 4: Benessere */}
            <div className="glass-card" style={{ padding: '32px', textAlign: 'center', border: '1px solid rgba(15, 118, 110, 0.08)' }}>
              <div style={{
                fontSize: '2.5rem',
                background: '#fee2e2',
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 20px auto'
              }}>❤️</div>
              <h4 style={{ fontWeight: 800, fontSize: '1.15rem', color: '#042f2e', marginBottom: '12px' }}>
                Massima Attenzione
              </h4>
              <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
                Attenzione focalizzata al 100% sulla salute fisica e mentale del cane tramite attività fisiche ed esplorative.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* -------------------- CHI SONO (ABOUT ME) -------------------- */}
      <AboutSection simulateCertificateDownload={simulateCertificateDownload} />

      {/* -------------------- SERVIZI (SERVICES) -------------------- */}
      <ServicesSection onServiceSelect={handleServiceSelect} />

      {/* -------------------- PRENOTAZIONI ONLINE & CALENDARIO -------------------- */}
      <BookingSection
        bookingForm={bookingForm}
        setBookingForm={setBookingForm}
        handleBookingSubmit={handleBookingSubmit}
        bookingRateLimit={bookingRateLimit}
        selectedDetails={selectedDetails}
        calendarDays={calendarDays}
        calMonthNameCapitalized={calMonthNameCapitalized}
        calYear={calYear}
        calMonth={calMonth}
        todayDate={todayDate}
        todayStr={todayStr}
        handleCalendarDayClick={handleCalendarDayClick}
        triggerToast={triggerToast}
        prevMonth={prevMonth}
        nextMonth={nextMonth}
        changeCalendarYear={changeCalendarYear}
      />

      {/* -------------------- RECENSIONI (REVIEWS) -------------------- */}
      <ReviewsSection
        reviews={reviews}
        reviewForm={reviewForm}
        setReviewForm={setReviewForm}
        handleReviewSubmit={handleReviewSubmit}
        handleReviewPhotoUpload={handleReviewPhotoUpload}
        averageStars={averageStars}
      />

      {/* -------------------- PHOTO GALLERY WITH CATEGORIES & LIGHTBOX -------------------- */}
      <GallerySection
        galleryImages={galleryImages}
        activeFilter={activeGalleryFilter}
        setActiveFilter={setActiveGalleryFilter}
        lightboxIndex={lightboxIndex}
        setLightboxIndex={setLightboxIndex}
        openLightbox={openLightbox}
        navigateLightbox={navigateLightbox}
      />

      {/* -------------------- ZONE SERVITE -------------------- */}
      <ZoneSection />

      {/* -------------------- FAQ -------------------- */}
      <FaqSection />

      {/* -------------------- CONTATTI & MAPPA (CONTACTS) -------------------- */}
      <ContactSection
        contactForm={contactForm}
        setContactForm={setContactForm}
        handleContactSubmit={handleContactSubmit}
        contactRateLimit={contactRateLimit}
      />

      {/* -------------------- FOOTER -------------------- */}
      <FooterSection />

      {/* ── WHATSAPP FLOATING ACTION BUTTON ─────────────────── */}
      <a
        href="https://wa.me/393467251989?text=Ciao%20Emanuele!%20Ho%20visto%20il%20sito%20WebDog%20e%20vorrei%20informazioni%20sui%20servizi."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chatta su WhatsApp"
        title="Scrivimi su WhatsApp"
        style={{
          position: 'fixed',
          bottom: '28px',
          right: '28px',
          zIndex: 1050,
          width: '60px',
          height: '60px',
          borderRadius: '50%',
          background: '#25D366',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(37,211,102,0.45)',
          transition: 'transform 0.2s, box-shadow 0.2s',
          textDecoration: 'none'
        }}
        onMouseOver={e => {
          e.currentTarget.style.transform = 'scale(1.12)';
          e.currentTarget.style.boxShadow = '0 12px 32px rgba(37,211,102,0.6)';
        }}
        onMouseOut={e => {
          e.currentTarget.style.transform = 'scale(1)';
          e.currentTarget.style.boxShadow = '0 8px 24px rgba(37,211,102,0.45)';
        }}
      >
        {/* WhatsApp SVG icon */}
        <svg width="30" height="30" viewBox="0 0 32 32" fill="white" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 2C8.268 2 2 8.268 2 16c0 2.46.644 4.766 1.77 6.77L2 30l7.43-1.746A13.93 13.93 0 0016 30c7.732 0 14-6.268 14-14S23.732 2 16 2zm0 25.6a11.55 11.55 0 01-5.88-1.604l-.42-.25-4.41 1.037 1.057-4.303-.274-.44A11.558 11.558 0 014.4 16C4.4 9.592 9.592 4.4 16 4.4S27.6 9.592 27.6 16 22.408 27.6 16 27.6zm6.39-8.67c-.35-.174-2.07-1.02-2.39-1.137-.32-.116-.553-.174-.785.174-.233.347-.9 1.137-1.103 1.37-.203.232-.406.26-.756.087-.35-.174-1.478-.545-2.815-1.738-1.04-.928-1.742-2.074-1.946-2.423-.203-.348-.022-.537.152-.71.157-.156.35-.406.524-.61.175-.202.233-.347.35-.578.116-.232.058-.434-.029-.61-.087-.174-.785-1.892-1.075-2.59-.283-.682-.57-.59-.785-.6l-.669-.012c-.232 0-.61.087-.928.434-.319.348-1.218 1.19-1.218 2.9 0 1.71 1.247 3.363 1.421 3.596.174.232 2.454 3.747 5.948 5.256.832.36 1.481.574 1.987.734.834.267 1.594.229 2.195.139.67-.1 2.07-.847 2.362-1.664.29-.817.29-1.517.203-1.664-.087-.145-.32-.232-.669-.406z"/>
        </svg>
      </a>

      {/* ── COOKIE BANNER (GDPR + Italian Cookie Law) ────────── */}
      <CookieBanner />

      {/* EMAIL / MESSAGE SUBMISSION MODAL */}
      {emailModalData !== null && (
        <EmailModal
          data={emailModalData}
          onClose={() => setEmailModalData(null)}
          triggerToast={triggerToast}
          addNotificationLog={addNotificationLog}
        />
      )}

      {/* REAL-TIME NOTIFICATION MANAGER STACK */}
      <NotificationToast toasts={toasts} removeToast={removeToast} />
    </div>
  );
}
