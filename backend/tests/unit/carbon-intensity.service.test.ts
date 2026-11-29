import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DateTime } from 'luxon';

import { createEnergyIntervals } from '../fixtures/energy.fixtures.js';

import { ERROR_CODES } from '../../src/types/error.types.js';

vi.mock('../../src/config/env.js', () => ({
  env: {
    carbonIntensityApiUrl: 'https://api.carbonintensity.org.uk',
  },
}));

const range = {
  from: '2026-12-01T00:00Z',
  to: '2026-12-02T00:00Z',
};

const start = DateTime.fromISO('2026-12-01T00:00:00Z');

const intervals = createEnergyIntervals(start, [60, 70, 80, 90]).map((interval) => ({
  ...interval,
  from: DateTime.fromISO(interval.from).toUTC().toFormat("yyyy-MM-dd'T'HH:mm'Z'"),
  to: DateTime.fromISO(interval.to).toUTC().toFormat("yyyy-MM-dd'T'HH:mm'Z'"),
}));

const fetchMock = vi.fn<typeof fetch>();

function mockResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

describe('Carbon Intensity Service', () => {
  let getEnergyIntervals: (typeof import('../../src/services/carbon-intensity.service.js'))['getEnergyIntervals'];

  beforeEach(async () => {
    vi.resetModules();

    fetchMock.mockReset();

    vi.stubGlobal('fetch', fetchMock);

    const service = await import('../../src/services/carbon-intensity.service.js');

    getEnergyIntervals = service.getEnergyIntervals;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('should retrieve valid energy intervals', async () => {
    fetchMock.mockResolvedValue(
      mockResponse({
        data: intervals,
      }),
    );

    const result = await getEnergyIntervals(range);

    expect(result).toEqual(intervals);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should request the correct provider endpoint', async () => {
    fetchMock.mockResolvedValue(
      mockResponse({
        data: intervals,
      }),
    );

    await getEnergyIntervals(range);

    const requestedUrl = String(fetchMock.mock.calls[0][0]);

    expect(decodeURIComponent(requestedUrl)).toBe(
      `https://api.carbonintensity.org.uk/generation/${range.from}/${range.to}`,
    );
  });

  it('should normalize unsorted energy intervals', async () => {
    fetchMock.mockResolvedValue(
      mockResponse({
        data: [intervals[2], intervals[0], intervals[3], intervals[1]],
      }),
    );

    const result = await getEnergyIntervals(range);

    expect(result).toEqual(intervals);
  });

  it('should remove duplicate energy intervals', async () => {
    fetchMock.mockResolvedValue(
      mockResponse({
        data: [...intervals, intervals[0]],
      }),
    );

    const result = await getEnergyIntervals(range);

    expect(result).toHaveLength(4);
  });

  it('should exclude intervals outside the requested range', async () => {
    fetchMock.mockResolvedValue(
      mockResponse({
        data: [
          {
            from: '2026-11-30T23:30Z',
            to: '2026-12-01T00:00Z',
            generationmix: [{ fuel: 'wind', perc: 100 }],
          },
          ...intervals,
        ],
      }),
    );

    const result = await getEnergyIntervals(range);

    expect(result).toEqual(intervals);
  });

  it('should reuse cached data for the same date range', async () => {
    fetchMock.mockImplementation(async () =>
      mockResponse({
        data: intervals,
      }),
    );

    const first = await getEnergyIntervals(range);
    const second = await getEnergyIntervals(range);

    expect(first).toEqual(second);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should request fresh data when the cache expires', async () => {
    vi.useFakeTimers();

    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));

    fetchMock.mockImplementation(async () =>
      mockResponse({
        data: intervals,
      }),
    );

    await getEnergyIntervals(range);

    vi.setSystemTime(new Date('2026-12-01T10:06:00Z'));

    await getEnergyIntervals(range);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('should request fresh data for a different date range', async () => {
    fetchMock.mockImplementation(async () =>
      mockResponse({
        data: intervals,
      }),
    );

    await getEnergyIntervals(range);

    await getEnergyIntervals({
      from: range.from,
      to: '2026-12-03T00:00Z',
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([400, 404, 429, 500, 503])('should handle provider HTTP error %i', async (status) => {
    fetchMock.mockResolvedValue(new Response(null, { status }));

    await expect(getEnergyIntervals(range)).rejects.toMatchObject({
      statusCode: 502,
      code: ERROR_CODES.ENERGY_PROVIDER_ERROR,
    });
  });

  it('should handle network failures', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(getEnergyIntervals(range)).rejects.toMatchObject({
      statusCode: 502,
      code: ERROR_CODES.ENERGY_PROVIDER_ERROR,
    });
  });

  it('should reject malformed JSON', async () => {
    fetchMock.mockResolvedValue(
      new Response('invalid-json', {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      }),
    );

    await expect(getEnergyIntervals(range)).rejects.toMatchObject({
      statusCode: 502,
      code: ERROR_CODES.ENERGY_PROVIDER_ERROR,
    });
  });

  it('should reject an invalid response structure', async () => {
    fetchMock.mockResolvedValue(
      mockResponse({
        unexpected: 'value',
      }),
    );

    await expect(getEnergyIntervals(range)).rejects.toMatchObject({
      statusCode: 502,
      code: ERROR_CODES.ENERGY_PROVIDER_ERROR,
    });
  });

  it.each([-10, 110])('should reject an invalid energy percentage: %i', async (perc) => {
    fetchMock.mockResolvedValue(
      mockResponse({
        data: [
          {
            ...intervals[0],
            generationmix: [{ fuel: 'wind', perc }],
          },
        ],
      }),
    );

    await expect(getEnergyIntervals(range)).rejects.toMatchObject({
      statusCode: 502,
      code: ERROR_CODES.ENERGY_PROVIDER_ERROR,
    });
  });

  it('should reject duplicate energy sources within an interval', async () => {
    fetchMock.mockResolvedValue(
      mockResponse({
        data: [
          {
            ...intervals[0],
            generationmix: [
              { fuel: 'wind', perc: 40 },
              { fuel: 'wind', perc: 60 },
            ],
          },
        ],
      }),
    );

    await expect(getEnergyIntervals(range)).rejects.toMatchObject({
      statusCode: 502,
      code: ERROR_CODES.ENERGY_PROVIDER_ERROR,
    });
  });

  it('should return an error when no energy data is available', async () => {
    fetchMock.mockResolvedValue(
      mockResponse({
        data: [],
      }),
    );

    await expect(getEnergyIntervals(range)).rejects.toMatchObject({
      statusCode: 503,
      code: ERROR_CODES.ENERGY_DATA_UNAVAILABLE,
    });
  });

  it('should handle a provider timeout', async () => {
    const controller = new AbortController();

    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);

    fetchMock.mockImplementation(async () => {
      const error = new DOMException('Request timed out', 'TimeoutError');

      controller.abort(error);

      throw error;
    });

    try {
      await expect(getEnergyIntervals(range)).rejects.toMatchObject({
        statusCode: 504,
        code: ERROR_CODES.ENERGY_PROVIDER_TIMEOUT,
      });

      expect(timeoutSpy).toHaveBeenCalledWith(10000);
      expect(controller.signal.aborted).toBe(true);
    } finally {
      timeoutSpy.mockRestore();
    }
  });
});
