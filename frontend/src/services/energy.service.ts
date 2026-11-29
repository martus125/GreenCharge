import { apiRequest } from './api';

import type {
  EnergyMixResponse,
  ChargingWindowResponse,
} from '../types/energy.types';

export function getEnergyMix(
  signal?: AbortSignal,
): Promise<EnergyMixResponse> {
  return apiRequest<EnergyMixResponse>(
    '/energy/mix',
    { signal },
  );
}

export function getBestChargingWindow(
  hours: number,
  signal?: AbortSignal,
): Promise<ChargingWindowResponse> {
  return apiRequest<ChargingWindowResponse>(
    `/energy/best-window?hours=${hours}`,
    { signal },
  );
}