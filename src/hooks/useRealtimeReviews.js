/**
 * useRealtimeReviews — Firebase Realtime Database sync hook for reviews
 *
 * Stessa architettura di useRealtimeBookings:
 *  • Firebase configurato → subscribe su `reviews/` con WebSocket,
 *    tutte le scritture propagano istantaneamente su ogni dispositivo.
 *  • Firebase non configurato → fallback solo su localStorage.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { ref, onValue, push, update, remove } from 'firebase/database';
import { database, FIREBASE_CONFIGURED } from '../firebase';

const LS_KEY = 'webdog_reviews';

const fromFirebase = (snapshot) => {
  const data = snapshot.val();
  if (!data) return [];
  return Object.entries(data)
    .map(([firebaseKey, val]) => ({ ...val, firebaseKey }))
    .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
};

const readLS = (defaultReviews) => {
  try {
    const saved = localStorage.getItem(LS_KEY);
    return saved ? JSON.parse(saved) : defaultReviews;
  } catch {
    return defaultReviews;
  }
};

const writeLS = (reviews) => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(reviews));
  } catch {
    // Quota exceeded — not critical
  }
};

export function useRealtimeReviews(defaultReviews) {
  const [reviews, setReviews] = useState(() => readLS(defaultReviews));
  const [syncStatus, setSyncStatus] = useState(
    FIREBASE_CONFIGURED ? 'connecting' : 'local'
  );

  const reviewsRef = useRef(reviews);
  useEffect(() => { reviewsRef.current = reviews; }, [reviews]);

  // ── Firebase real-time listener ──────────────────────────
  useEffect(() => {
    if (!FIREBASE_CONFIGURED || !database) return;

    const dbRef = ref(database, 'reviews');
    let seeded = false;

    const unsubscribeOnValue = onValue(
      dbRef,
      (snapshot) => {
        const remote = fromFirebase(snapshot);

        if (remote.length === 0 && !seeded) {
          seeded = true;
          const existing = readLS(defaultReviews);
          if (existing && existing.length > 0) {
            existing.forEach((review) => {
              const { firebaseKey: _fk, ...clean } = review;
              push(dbRef, clean);
            });
            return; // onValue will fire again after the seed push
          }
        }

        seeded = true;
        setReviews(remote);
        writeLS(remote);
        setSyncStatus('synced');
      },
      (error) => {
        console.warn('[WebDog] Firebase reviews onValue error:', error.message);
        setSyncStatus('error');
      }
    );

    return () => {
      unsubscribeOnValue();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Public API ───────────────────────────────────────────

  /** Add a new review — writes to Firebase or localStorage */
  const addReview = useCallback(async (newReview) => {
    if (FIREBASE_CONFIGURED && database) {
      try {
        const { firebaseKey: _fk, ...clean } = newReview;
        await push(ref(database, 'reviews'), clean);
      } catch (err) {
        console.warn('[WebDog] addReview Firebase error:', err);
        setReviews((prev) => {
          const updated = [newReview, ...prev];
          writeLS(updated);
          return updated;
        });
      }
    } else {
      setReviews((prev) => {
        const updated = [newReview, ...prev];
        writeLS(updated);
        return updated;
      });
    }
  }, []);

  /** Update one or more fields of an existing review */
  const updateReview = useCallback(async (id, changes) => {
    const review = reviewsRef.current.find((r) => r.id === id);
    if (FIREBASE_CONFIGURED && database && review?.firebaseKey) {
      try {
        await update(ref(database, `reviews/${review.firebaseKey}`), changes);
      } catch (err) {
        console.warn('[WebDog] updateReview Firebase error:', err);
        setReviews((prev) => {
          const updated = prev.map((r) => (r.id === id ? { ...r, ...changes } : r));
          writeLS(updated);
          return updated;
        });
      }
    } else {
      setReviews((prev) => {
        const updated = prev.map((r) => (r.id === id ? { ...r, ...changes } : r));
        writeLS(updated);
        return updated;
      });
    }
  }, []);

  /** Delete a review by its app-level id */
  const deleteReviewById = useCallback(async (id) => {
    const review = reviewsRef.current.find((r) => r.id === id);
    if (FIREBASE_CONFIGURED && database && review?.firebaseKey) {
      try {
        await remove(ref(database, `reviews/${review.firebaseKey}`));
      } catch (err) {
        console.warn('[WebDog] deleteReview Firebase error:', err);
        setReviews((prev) => {
          const updated = prev.filter((r) => r.id !== id);
          writeLS(updated);
          return updated;
        });
      }
    } else {
      setReviews((prev) => {
        const updated = prev.filter((r) => r.id !== id);
        writeLS(updated);
        return updated;
      });
    }
  }, []);

  return {
    reviews,
    addReview,
    updateReview,
    deleteReviewById,
    reviewSyncStatus: syncStatus,
  };
}
