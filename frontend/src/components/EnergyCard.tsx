import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import { Award, Info } from 'lucide-react';

import type {
  DailyEnergyMix,
} from '../types/energy.types';

import { formatDate } from '../utils/date.utils';

import {
  getEnergyColor,
  formatFuelName,
  CLEAN_ENERGY_SOURCES,
} from '../utils/energy.utils';

interface EnergyCardProps {
  day: DailyEnergyMix;
  label: string;
  isGreenest: boolean;
}

export default function EnergyCard({
  day,
  label,
  isGreenest,
}: EnergyCardProps) {
  const sources = [...day.sources].sort(
    (a, b) => b.perc - a.perc,
  );

  return (
    <article
      className={`card energy-card ${
        isGreenest ? 'greenest-card' : ''
      }`}
    >
      <div className="energy-card-header">
        <div>
          <h3>{label}</h3>
          <p className="muted">
            {formatDate(day.date)}
          </p>
        </div>

        {isGreenest && (
          <span className="green-badge">
            <Award size={14} />
            Greenest
          </span>
        )}
      </div>

      {day.cleanEnergyPercentage === null ? (
        <div className="empty-chart">
          <Info size={26} />
          <p>No forecast available yet.</p>
        </div>
      ) : (
        <>
          <div className="energy-chart">
            <ResponsiveContainer
              width="100%"
              height={220}
            >
              <PieChart>
                <Pie
                  data={sources}
                  dataKey="perc"
                  nameKey="fuel"
                  innerRadius={67}
                  outerRadius={92}
                  paddingAngle={2}
                  stroke="none"
                >
                  {sources.map((source) => (
                    <Cell
                      key={source.fuel}
                      fill={getEnergyColor(source.fuel)}
                    />
                  ))}
                </Pie>

                <Tooltip />
              </PieChart>
            </ResponsiveContainer>

            <div className="chart-center">
              <strong>
                  {day.cleanEnergyPercentage.toFixed(2)}%
              </strong>
              <span>Clean energy</span>
            </div>
          </div>

          <div className="energy-legend">
            {sources.map((source) => (
              <div
                className="energy-legend-row"
                key={source.fuel}
              >
                <span
                  className="legend-dot"
                  style={{
                    backgroundColor: getEnergyColor(
                      source.fuel,
                    ),
                  }}
                />

                <span className="fuel-name">
                  {formatFuelName(source.fuel)}
                </span>

                {CLEAN_ENERGY_SOURCES.includes(
                  source.fuel,
                ) && (
                  <span className="clean-label">
                    Clean
                  </span>
                )}

                <strong>
                  {source.perc.toFixed(1)}%
                </strong>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="forecast-coverage">
        <div className="coverage-heading">
          <span>Data coverage</span>
          <strong>{day.coveragePercentage}%</strong>
        </div>

        <div
          className="progress-track"
          role="progressbar"
          aria-label="Data coverage"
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
          {day.intervalCount} of{' '}
          {day.expectedIntervalCount} intervals
        </span>

        {!day.isComplete && (
          <p className="forecast-warning">
            <Info size={14} />
            {day.intervalCount ? 'Partial data available' : 'No data available'}
          </p>
        )}
      </div>
    </article>
  );
}
