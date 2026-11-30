import { formatNumber, hourUnit, useLanguage } from '../i18n/language';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { ArrowRight, CalendarDays, Clock, Info, Leaf, Zap } from 'lucide-react';

import LoadingState from '../components/LoadingState';
import ErrorMessage from '../components/ErrorMessage';

import { getBestChargingWindow } from '../services/energy.service';

import { formatDateTime } from '../utils/date.utils';

import type { ChargingWindowResponse } from '../types/energy.types';

import type { ReservationDraft } from '../types/reservation.types';

const ChargingForecast = lazy(() => import('../components/ChargingForecast'));

interface SmartChargingProps {
  onReserve: (draft: ReservationDraft) => void;
}

export default function SmartCharging({ onReserve }: SmartChargingProps) {
  const { t, locale, language } = useLanguage();
  const [hours, setHours] = useState(3);

  const [result, setResult] = useState<ChargingWindowResponse | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const requestRef = useRef<AbortController | null>(null);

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
      const response = await getBestChargingWindow(hours, controller.signal);

      if (!controller.signal.aborted) {
        setResult(response);
      }
    } catch (err: unknown) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Unable to find a charging window.');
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
          <span className="eyebrow">{t('SMART CHARGING')}</span>

          <h1>{t('Find your greenest charging time')}</h1>

          <p>
            {t(
              'Plan your next charge around the cleanest available electricity generation forecast.',
            )}
          </p>
        </div>
      </header>

      <div className="info-strip">
        <span>
          <CalendarDays size={17} />
          {t('Tomorrow and the day after tomorrow')}
        </span>

        <span>
          <Clock size={17} />
          Europe/London
        </span>
      </div>

      <section className="card charging-settings">
        <h2>{t('Charging duration')}</h2>

        <p className="muted">{t('Select how long you need to charge your electric vehicle.')}</p>

        <div className="duration-options" role="group" aria-label={t('Charging duration')}>
          {[1, 2, 3, 4, 5, 6].map((duration) => (
            <button
              key={duration}
              className={`duration-option ${hours === duration ? 'selected' : ''}`}
              aria-pressed={hours === duration}
              disabled={loading}
              onClick={() => selectDuration(duration)}
            >
              <strong>{duration}</strong> <span>{hourUnit(language, duration)}</span>
            </button>
          ))}
        </div>

        <button
          className="button button-primary find-button"
          onClick={findBestWindow}
          disabled={loading}
        >
          <Zap size={18} />

          {loading ? t('Finding the best time...') : t('Find best charging time')}
        </button>
      </section>

      {loading && <LoadingState message="Analyzing available energy forecasts..." />}

      {error && <ErrorMessage message={error} onRetry={findBestWindow} />}

      {result && (
        <section className="recommendation-card">
          <div className="recommendation-heading">
            <Leaf size={24} />

            <span className="eyebrow">{t('RECOMMENDED CHARGING WINDOW')}</span>
          </div>

          <div className="recommendation-grid">
            <div className="recommendation-score">
              <strong>{formatNumber(language, result.window.cleanEnergyPercentage, 1)}%</strong>

              <span>{t('Average clean energy')}</span>
            </div>

            <div className="recommendation-details">
              <div>
                <span>{t('Start time')}</span>

                <strong>{formatDateTime(result.window.startTime, false, locale)}</strong>
              </div>

              <div>
                <span>{t('End time')}</span>

                <strong>{formatDateTime(result.window.endTime, false, locale)}</strong>
              </div>

              <div>
                <span>{t('Charging duration')}</span>

                <strong>{result.window.durationHours}h</strong>
              </div>
            </div>
          </div>

          <p className="recommendation-reason">
            {t(
              'This continuous slot had the highest average share of clean energy among available windows of the selected duration. When scores are equal, the earlier slot is selected.',
            )}
          </p>

          {!result.forecastCoverage.isComplete && (
            <div className="recommendation-warning">
              <Info size={18} />

              <p>
                {t(
                  'The forecast is incomplete. This is the best continuous charging window within the currently available data.',
                )}
              </p>
            </div>
          )}

          <div className="recommendation-footer">
            <span className="muted">
              {t('Forecast coverage: {count} / {total} intervals', {
                count: result.forecastCoverage.intervalCount,
                total: result.forecastCoverage.expectedIntervalCount,
              })}
            </span>

            <button
              className="button button-primary"
              onClick={() =>
                onReserve({
                  startTime: result.window.startTime,
                  durationHours: result.window.durationHours,
                })
              }
            >
              {t('Reserve this time')}
              <ArrowRight size={18} />
            </button>
          </div>
        </section>
      )}
      {!!result?.forecast?.length && (
        <Suspense fallback={null}>
          <ChargingForecast result={result} />
        </Suspense>
      )}
    </div>
  );
}
