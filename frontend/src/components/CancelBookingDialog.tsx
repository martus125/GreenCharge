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
        <h2 id={titleId}>Cancel reservation?</h2>
        <p id={descriptionId}>
          Release your booking at <strong>{booking.chargerName}</strong> from{' '}
          {formatDateTime(booking.startTime, true)} to {formatDateTime(booking.endTime, true)}{' '}
          (London).
        </p>
        {error && (
          <p className="booking-warning" role="alert">
            {error}
          </p>
        )}
        {!canConfirm && !pending && !error && (
          <p role="status">This reservation has ended and can no longer be cancelled.</p>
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
            Keep reservation
          </button>
          <button
            type="button"
            className="button button-danger"
            disabled={pending || !canConfirm}
            onClick={onConfirm}
          >
            {pending ? 'Cancelling…' : 'Confirm cancellation'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
