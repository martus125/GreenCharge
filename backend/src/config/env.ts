import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  carbonIntensityApiUrl:
    process.env.CARBON_INTENSITY_API_URL ??
    'https://api.carbonintensity.org.uk',
  databaseUrl: process.env.DATABASE_URL ?? '',
};