import { useState } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DateTime } from 'luxon';

import { formatNumber, useLanguage } from '../i18n/language';
import type { ChargingWindowResponse } from '../types/energy.types';
import { ENERGY_TIME_ZONE, formatDateTime } from '../utils/date.utils';
import { FORECAST_INTERVAL_MS, getForecastPoints } from '../utils/forecast.utils';

export default function ChargingForecast({ result }: { result: ChargingWindowResponse }) {
  const { language, locale, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const from = Date.parse(result.forecastCoverage.from);
  const to = Date.parse(result.forecastCoverage.to);

  return (
    <details
      className="card charging-forecast"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <ChartNoAxesCombined size={18} aria-hidden="true" /> {t('Hourly energy forecast')}
      </summary>
      {open && (
        <figure aria-label={t('Clean energy share by time')}>
          <ResponsiveContainer width="100%" height={255}>
            <LineChart
              data={getForecastPoints(result)}
              margin={{ top: 12, right: 20, bottom: 0, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="time"
                type="number"
                domain={[from, to]}
                tickCount={5}
                minTickGap={24}
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickFormatter={(time: number) =>
                  DateTime.fromMillis(time, { zone: ENERGY_TIME_ZONE, locale }).toFormat(
                    'dd LLL HH:mm',
                  )
                }
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                width={44}
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickFormatter={(share: number) => `${share}%`}
              />
              <ReferenceArea
                x1={Date.parse(result.window.startTime)}
                x2={Date.parse(result.window.endTime)}
                fill="var(--accent)"
                fillOpacity={0.18}
                strokeOpacity={0}
              />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                labelStyle={{ color: 'var(--text)' }}
                itemStyle={{ color: 'var(--text)' }}
                labelFormatter={(time) => {
                  const start =
                    Math.floor(Number(time) / FORECAST_INTERVAL_MS) * FORECAST_INTERVAL_MS;
                  return formatDateTime(new Date(start).toISOString(), true, locale);
                }}
                formatter={(share) =>
                  typeof share === 'number' ? `${formatNumber(language, share, 1)}%` : share
                }
              />
              <Line
                name={t('Clean energy')}
                type="stepAfter"
                dataKey="share"
                stroke="var(--accent)"
                strokeWidth={2}
                dot={{ r: 1.5, strokeWidth: 0, fill: 'var(--accent)' }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
          <figcaption>
            <span>
              <i aria-hidden="true" /> {t('Recommended window')}
            </span>
            <span>{t('Gaps indicate missing forecast data.')}</span>
            <span>Europe/London</span>
          </figcaption>
        </figure>
      )}
    </details>
  );
}
