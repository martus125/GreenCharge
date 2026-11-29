import { useEffect, useRef, useState } from 'react';

import {
  ArrowRight,
  CalendarDays,
  Clock,
  Info,
  Leaf,
  Zap,
} from 'lucide-react';

import LoadingState from '../components/LoadingState';
import ErrorMessage from '../components/ErrorMessage';

import {
  getBestChargingWindow,
} from '../services/energy.service';

import {
  formatDateTime,
} from '../utils/date.utils';

import type {
  ChargingWindowResponse,
} from '../types/energy.types';

import type {
  ReservationDraft,
} from '../types/reservation.types';

interface SmartChargingProps {
  onReserve: (draft: ReservationDraft) => void;
}

export default function SmartCharging({
  onReserve,
}: SmartChargingProps) {
  const [hours, setHours] = useState(3);

  const [result, setResult] =
    useState<ChargingWindowResponse | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const requestRef =
    useRef<AbortController | null>(null);

  useEffect(() => {
    return () => requestRef.current?.abort();
  }, []);

  function selectDuration(duration: number) {
    setHours(duration);
    setResult(null);
    setError(null);
  }

  async function findBestWindow() {
    requestRef.current?.abort();

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await getBestChargingWindow(
        hours,
        controller.signal,
      );

      if (!controller.signal.aborted) {
        setResult(response);
      }
    } catch (err: unknown) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to find a charging window.',
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <span className="eyebrow">
            SMART CHARGING
          </span>

          <h1>Find your greenest charging time</h1>

          <p>
            Plan your next charge around the cleanest
            available electricity generation forecast.
          </p>
        </div>
      </header>

      <div className="info-strip">
        <span>
          <CalendarDays size={17} />
          Tomorrow and the day after tomorrow
        </span>

        <span>
          <Clock size={17} />
          Europe/London
        </span>
      </div>

      <section className="card charging-settings">
        <h2>Charging duration</h2>

        <p className="muted">
          Select how long you need to charge your
          electric vehicle.
        </p>

        <div
          className="duration-options"
          role="group"
          aria-label="Charging duration"
        >
          {[1, 2, 3, 4, 5, 6].map((duration) => (
            <button
              key={duration}
              className={`duration-option ${
                hours === duration ? 'selected' : ''
              }`}
              aria-pressed={hours === duration}
              disabled={loading}
              onClick={() => selectDuration(duration)}
            >
              <strong>{duration}</strong>{' '}

              <span>
                {duration === 1 ? 'hour' : 'hours'}
              </span>
            </button>
          ))}
        </div>

        <button
          className="button button-primary find-button"
          onClick={findBestWindow}
          disabled={loading}
        >
          <Zap size={18} />

          {loading
            ? 'Finding the best time...'
            : 'Find best charging time'}
        </button>
      </section>

      {loading && (
        <LoadingState message="Analyzing available energy forecasts..." />
      )}

      {error && (
        <ErrorMessage
          message={error}
          onRetry={findBestWindow}
        />
      )}

      {result && (
        <section className="recommendation-card">
          <div className="recommendation-heading">
            <Leaf size={24} />

            <span className="eyebrow">
              RECOMMENDED CHARGING WINDOW
            </span>
          </div>

          <div className="recommendation-grid">
            <div className="recommendation-score">
              <strong>
                {result.window.cleanEnergyPercentage.toFixed(1)}%
              </strong>

              <span>Average clean energy</span>
            </div>

            <div className="recommendation-details">
              <div>
                <span>Start time</span>

                <strong>
                  {formatDateTime(
                    result.window.startTime,
                  )}
                </strong>
              </div>

              <div>
                <span>End time</span>

                <strong>
                  {formatDateTime(
                    result.window.endTime,
                  )}
                </strong>
              </div>

              <div>
                <span>Charging duration</span>

                <strong>
                  {result.window.durationHours}h
                </strong>
              </div>
            </div>
          </div>

          <p className="recommendation-reason">
            This continuous slot had the highest average share of clean energy
            among available windows of the selected duration. When scores are equal,
            the earlier slot is selected.
          </p>

          {!result.forecastCoverage.isComplete && (
            <div className="recommendation-warning">
              <Info size={18} />

              <p>
                The forecast is incomplete. This is
                the best continuous charging window
                within the currently available data.
              </p>
            </div>
          )}

          <div className="recommendation-footer">
            <span className="muted">
              Forecast coverage:{' '}
              {result.forecastCoverage.intervalCount}
              {' / '}
              {result.forecastCoverage.expectedIntervalCount}
              {' intervals'}
            </span>

            <button
              className="button button-primary"
              onClick={() =>
                onReserve({
                  startTime: result.window.startTime,
                  durationHours:
                    result.window.durationHours,
                })
              }
            >
              Reserve this time
              <ArrowRight size={18} />
            </button>
          </div>
        </section>
      )}

      <section className="card algorithm-info">
        <div className="algorithm-info-icon">
          <Info size={23} />
        </div>

        <div>
          <h3>How does it work?</h3>

          <p>
            GreenCharge analyzes consecutive 30-minute
            energy intervals using a sliding window
            algorithm. It finds the continuous charging
            period with the highest average share of
            wind, solar, nuclear, hydro and biomass
            energy.
          </p>

          <p>
            Charging windows can cross midnight.
            Missing forecast intervals are never
            treated as valid charging periods.
          </p>
        </div>
      </section>
    </div>
  );
}
