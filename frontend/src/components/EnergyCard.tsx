import { formatNumber, useLanguage } from '../i18n/language';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

import { Award, Info } from 'lucide-react';

import type { DailyEnergyMix } from '../types/energy.types';

import { formatDate } from '../utils/date.utils';

import { getEnergyColor, formatFuelName, CLEAN_ENERGY_SOURCES } from '../utils/energy.utils';

interface EnergyCardProps {
  day: DailyEnergyMix;
  label: string;
  isGreenest: boolean;
}

export default function EnergyCard({ day, label, isGreenest }: EnergyCardProps) {
  const { t, language, locale } = useLanguage();
  const sources = [...day.sources].sort((a, b) => b.perc - a.perc);

  return (
    <article className={`card energy-card ${isGreenest ? 'greenest-card' : ''}`}>
      <div className="energy-card-header">
        <div>
          <h3>{label}</h3>
          <p className="muted">{formatDate(day.date, locale)}</p>
        </div>

        {isGreenest && (
          <span className="green-badge">
            <Award size={14} />
            {t('Greenest')}
          </span>
        )}
      </div>

      {day.cleanEnergyPercentage === null ? (
        <div className="empty-chart">
          <Info size={26} />
          <p>{t('No forecast available yet.')}</p>
        </div>
      ) : (
        <>
          <div className="energy-chart">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={sources.map((source) => ({
                    ...source,
                    label: t(formatFuelName(source.fuel)),
                  }))}
                  dataKey="perc"
                  nameKey="label"
                  innerRadius={67}
                  outerRadius={92}
                  paddingAngle={2}
                  stroke="none"
                >
                  {sources.map((source) => (
                    <Cell key={source.fuel} fill={getEnergyColor(source.fuel)} />
                  ))}
                </Pie>

                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  itemStyle={{ color: 'var(--text)' }}
                  labelStyle={{ color: 'var(--text)' }}
                  formatter={(value) =>
                    typeof value === 'number' ? `${formatNumber(language, value, 1)}%` : value
                  }
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="chart-center">
              <strong>{formatNumber(language, day.cleanEnergyPercentage, 2)}%</strong>
              <span>{t('Clean energy')}</span>
            </div>
          </div>

          <div className="energy-legend">
            {sources.map((source) => (
              <div className="energy-legend-row" key={source.fuel}>
                <span
                  className="legend-dot"
                  style={{
                    backgroundColor: getEnergyColor(source.fuel),
                  }}
                />

                <span className="fuel-name">{t(formatFuelName(source.fuel))}</span>

                {CLEAN_ENERGY_SOURCES.includes(source.fuel) && (
                  <span className="clean-label">{t('Clean')}</span>
                )}

                <strong>{formatNumber(language, source.perc, 1)}%</strong>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="forecast-coverage">
        <div className="coverage-heading">
          <span>{t('Data coverage')}</span>
          <strong>{formatNumber(language, day.coveragePercentage)}%</strong>
        </div>

        <div
          className="progress-track"
          role="progressbar"
          aria-label={t('Data coverage')}
          aria-valuenow={day.coveragePercentage}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            style={{
              width: `${day.coveragePercentage}%`,
            }}
          />
        </div>

        <span className="muted">
          {t('{count} of {total} intervals', {
            count: day.intervalCount,
            total: day.expectedIntervalCount,
          })}
        </span>

        {!day.isComplete && (
          <p className="forecast-warning">
            <Info size={14} />
            {day.intervalCount ? t('Partial data available') : t('No data available')}
          </p>
        )}
      </div>
    </article>
  );
}
