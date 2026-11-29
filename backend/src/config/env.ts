import dotenv from 'dotenv';

dotenv.config({ quiet: true });

export const env = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  trustProxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 0),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  carbonIntensityApiUrl:
    process.env.CARBON_INTENSITY_API_URL ?? 'https://api.carbonintensity.org.uk',
  databaseUrl: process.env.DATABASE_URL ?? '',
  sessionSecret: process.env.SESSION_SECRET ?? '',
};
