export const ENERGY_COLORS: Record<string, string> = {
  wind: '#25875b',
  nuclear: '#8b7ac8',
  biomass: '#8ca85e',
  hydro: '#4298c7',
  solar: '#eab64c',
  gas: '#94a3b8',
  coal: '#475569',
  imports: '#c4b5a5',
  other: '#cbd5e1',
};

export const CLEAN_ENERGY_SOURCES = [
  'wind',
  'nuclear',
  'biomass',
  'hydro',
  'solar',
];

export function getEnergyColor(fuel: string): string {
  return ENERGY_COLORS[fuel] ?? '#d1d5db';
}

export function formatFuelName(fuel: string): string {
  return fuel.charAt(0).toUpperCase() + fuel.slice(1);
}