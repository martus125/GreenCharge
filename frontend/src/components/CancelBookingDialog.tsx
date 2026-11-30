import { localizeError, useLanguage } from '../i18n/language';
import { useEffect, useId, useRef } from 'react';
import { CircleAlert } from 'lucide-react';

import type { Reservation } from '../types/reservation.types';
import { formatDateTime } from '../utils/date.utils';

interface CancelBookingDialogProps {
  booking: Reservation;
  pending: boolean;
  canConfirm: boolean;
  error: string | null;
  onDismiss: () => void;
  onConfirm: () => void;
}

export default function CancelBookingDialog({
  booking,
  pending,
  canConfirm,
  error,
  onDismiss,
  onConfirm,
}: CancelBookingDialogProps) {
  const { t, locale, language } = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    keepRef.current?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="card booking-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onDismiss();
      }}
    >
      <div className="booking-dialog-content" aria-busy={pending}>
        <CircleAlert className="booking-warning" size={24} aria-hidden="true" />
        <h2 id={titleId}>{t('Cancel reservation?')}</h2>
        <p id={descriptionId}>
          {t('Release your booking at {charger} from {start} to {end} (London).', {
            charger: booking.chargerName,
            start: formatDateTime(booking.startTime, true, locale),
            end: formatDateTime(booking.endTime, true, locale),
          })}
        </p>
        {error && (
          <p className="booking-warning" role="alert">
            {localizeError(language, error)}
          </p>
        )}
        {!canConfirm && !pending && !error && (
          <p role="status">{t('This reservation has ended and can no longer be cancelled.')}</p>
        )}
        <div className="booking-dialog-actions">
          <button
            type="button"
            ref={keepRef}
            className="button button-secondary"
            aria-disabled={pending}
            onClick={() => {
              if (!pending) onDismiss();
            }}
          >
            {t('Keep reservation')}
          </button>
          <button
            type="button"
            className="button button-danger"
            disabled={pending || !canConfirm}
            onClick={onConfirm}
          >
            {pending ? t('Cancelling…') : t('Confirm cancellation')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
