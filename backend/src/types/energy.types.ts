export const CLEAN_ENERGY_SOURCES = ['biomass', 'nuclear', 'hydro', 'wind', 'solar'] as const;

export interface EnergySource {
  fuel: string;
  perc: number;
}

export interface EnergyInterval {
  from: string;
  to: string;
  generationmix: EnergySource[];
}

export interface EnergyDateRange {
  from: string;
  to: string;
}
export interface DailyEnergyMix {
  date: string;
  sources: EnergySource[];
  cleanEnergyPercentage: number | null;
  intervalCount: number;
  expectedIntervalCount: number;
  coveragePercentage: number;
  isComplete: boolean;
  availableUntil: string | null;
}

export interface EnergyMixResponse {
  timeZone: string;
  days: DailyEnergyMix[];
  greenestDay: string | null;
}

export interface ChargingWindow {
  startTime: string;
  endTime: string;
  durationHours: number;
  intervalCount: number;
  cleanEnergyPercentage: number;
}

export interface ChargingWindowResponse {
  window: ChargingWindow;
  forecast: {
    startTime: string;
    cleanEnergyPercentage: number;
  }[];
  forecastCoverage: {
    from: string;
    to: string;
    intervalCount: number;
    expectedIntervalCount: number;
    isComplete: boolean;
  };
}
