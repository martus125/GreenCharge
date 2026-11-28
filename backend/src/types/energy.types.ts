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
