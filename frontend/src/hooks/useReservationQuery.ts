import { useEffect, useState } from 'react';

import { reservationError } from '../utils/reservation.utils';

type QueryResult<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; message: string };

export function useReservationQuery<T>(
  load: (signal: AbortSignal) => Promise<T>,
  describeError: (error: unknown, fallback: string) => string = reservationError,
) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    load: typeof load;
    version: number;
    value: QueryResult<T>;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setResult({ load, version, value: { status: 'ready', data } });
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          const message = describeError(error, 'Unable to load reservation data.');
          setResult({ load, version, value: { status: 'error', message } });
        }
      },
    );

    return () => controller.abort();
  }, [load, version, describeError]);

  const current: QueryResult<T> =
    result?.load === load && result.version === version ? result.value : { status: 'loading' };

  return { result: current, refresh: () => setVersion((previous) => previous + 1) };
}
