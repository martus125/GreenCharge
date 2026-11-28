import { env } from '../config/env.js';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';

import { normalizeIntervals } from '../utils/energy.utils.js';

import { energyApiResponseSchema } from '../validators/energy.schemas.js';

import type { EnergyDateRange, EnergyInterval } from '../types/energy.types.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10000;

interface CacheEntry {
  key: string;
  data: EnergyInterval[];
  expiresAt: number;
}

let cache: CacheEntry | null = null;

export async function getEnergyIntervals(range: EnergyDateRange): Promise<EnergyInterval[]> {
  const cacheKey = `${range.from}/${range.to}`;

  if (cache && cache.key === cacheKey && cache.expiresAt > Date.now()) {
    return cache.data;
  }

  const baseUrl = env.carbonIntensityApiUrl.replace(/\/+$/, '');

  const url = `${baseUrl}/generation/${range.from}/${range.to}`;

  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
      signal,
    });

    if (!response.ok) {
      throw new AppError(
        502,
        ERROR_CODES.ENERGY_PROVIDER_ERROR,
        'Unable to retrieve energy generation data.',
      );
    }

    const payload: unknown = await response.json();

    const result = energyApiResponseSchema.safeParse(payload);

    if (!result.success) {
      throw new AppError(
        502,
        ERROR_CODES.ENERGY_PROVIDER_ERROR,
        'Invalid response from the energy provider.',
      );
    }

    const intervals = normalizeIntervals(result.data.data, range);

    if (intervals.length === 0) {
      throw new AppError(
        503,
        ERROR_CODES.ENERGY_DATA_UNAVAILABLE,
        'Energy data is currently unavailable.',
      );
    }

    cache = {
      key: cacheKey,
      data: intervals,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };

    return intervals;
  } catch (error: unknown) {
    if (error instanceof AppError) {
      throw error;
    }

    if (signal.aborted) {
      throw new AppError(
        504,
        ERROR_CODES.ENERGY_PROVIDER_TIMEOUT,
        'The energy provider did not respond in time.',
      );
    }

    throw new AppError(
      502,
      ERROR_CODES.ENERGY_PROVIDER_ERROR,
      'The energy provider is currently unavailable.',
    );
  }
}
