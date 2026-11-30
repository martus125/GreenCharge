import { formatNumber, useLanguage } from '../i18n/language';
import { useEffect, useState } from 'react';

import { ArrowRight, Clock, Leaf, RefreshCw, Zap } from 'lucide-react';

import EnergyCard from '../components/EnergyCard';
import LoadingState from '../components/LoadingState';
import ErrorMessage from '../components/ErrorMessage';

import { getEnergyMix } from '../services/energy.service';
import { formatDate } from '../utils/date.utils';

import type { EnergyMixResponse } from '../types/energy.types';

interface DashboardProps {
  onPlanCharging: () => void;
}

const DAY_LABELS = ['Today', 'Tomorrow', 'Day after tomorrow'];

export default function Dashboard({ onPlanCharging }: DashboardProps) {
  const { t, locale, language } = useLanguage();
  const [data, setData] = useState<EnergyMixResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getEnergyMix(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;

        setData(result);
        setError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;

        setError(err instanceof Error ? err.message : 'Unable to load energy data.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [refreshKey]);

  function refresh() {
    setLoading(true);
    setError(null);
    setRefreshKey((previous) => previous + 1);
  }

  const greenest = data?.days.find((day) => day.date === data.greenestDay);
  const hasPartialData = data?.days.some((day) => !day.isComplete);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <span className="eyebrow">{t('ENERGY INSIGHTS')}</span>

          <h1>{t('Energy overview')}</h1>

          <p>{t('Discover the UK energy mix and find a cleaner way to charge your vehicle.')}</p>
        </div>

        <button className="button button-secondary" onClick={refresh} disabled={loading}>
          <RefreshCw size={17} />
          {t('Refresh data')}
        </button>
      </header>

      <div className="info-strip">
        <span>
          <Leaf size={17} />
          {t('UK electricity generation')}
        </span>

        <span>
          <Clock size={17} />
          Europe/London
        </span>

        <a href="https://carbonintensity.org.uk/" target="_blank" rel="noreferrer">
          Carbon Intensity API
        </a>
      </div>

      {loading ? (
        <LoadingState message="Fetching energy data. The server may take a moment to wake up." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={refresh} />
      ) : data ? (
        <>
          <section className="info-strip energy-summary">
            <Leaf size={22} aria-hidden="true" />
            <div>
              <h2>{t('Greenest day with complete data')}</h2>
              {greenest?.cleanEnergyPercentage != null ? (
                <p>
                  <strong>
                    {formatDate(greenest.date, locale)} ·{' '}
                    {t('{share}% clean energy.', {
                      share: formatNumber(language, greenest.cleanEnergyPercentage, 2),
                    })}
                  </strong>{' '}
                  {t(
                    'It has the highest average share of clean sources among days with complete data.',
                  )}
                </p>
              ) : (
                <p>
                  {t(
                    'A greenest day cannot be identified until at least one day has complete data.',
                  )}
                </p>
              )}
              {hasPartialData && (
                <p>
                  {t('Some days have missing intervals and cannot be included in the comparison.')}
                </p>
              )}
            </div>
          </section>
          <div className="energy-grid">
            {data.days.map((day, index) => (
              <EnergyCard
                key={day.date}
                day={day}
                label={t(DAY_LABELS[index] ?? day.date)}
                isGreenest={day.date === data.greenestDay}
              />
            ))}
          </div>

          <p className="section-note">
            Clean energy includes wind, solar, nuclear, hydro and biomass. Daily averages are based
            on available 30-minute intervals. These shares describe the electricity mix. Actual CO₂
            emissions depend on the carbon intensity of that mix.
          </p>
        </>
      ) : null}

      <section className="charging-banner">
        <div className="banner-icon">
          <Zap size={30} />
        </div>

        <div className="banner-content">
          <span className="eyebrow">{t('SMART CHARGING')}</span>

          <h2>{t('Make every charge count.')}</h2>

          <p>
            {t(
              'Find the time when your vehicle can charge using the highest share of clean energy.',
            )}
          </p>
        </div>

        <button className="button button-primary" onClick={onPlanCharging}>
          {t('Plan a charge')}
          <ArrowRight size={18} />
        </button>
      </section>
    </div>
  );
}
