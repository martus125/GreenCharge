import dotenv from 'dotenv';
import { z } from 'zod';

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

const httpUrl = z.url({ protocol: /^https?$/ });
const startupSchema = z.object({
  PORT: z.number().int().min(1).max(65535),
  NODE_ENV: z.enum(['development', 'production', 'test']),
  TRUST_PROXY_HOPS: z.number().int().nonnegative(),
  FRONTEND_URL: httpUrl.refine((value) => URL.parse(value)?.origin === value),
  CARBON_INTENSITY_API_URL: httpUrl,
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }).refine((value) => {
    const url = URL.parse(value);
    return !!url?.hostname && url.pathname.length > 1;
  }),
  SESSION_SECRET: z.string().regex(/^[a-f0-9]{64}$/i),
});

export function validateEnvironment(config: typeof env) {
  const result = startupSchema.safeParse({
    PORT: config.port,
    NODE_ENV: config.nodeEnv,
    TRUST_PROXY_HOPS: config.trustProxyHops,
    FRONTEND_URL: config.frontendUrl,
    CARBON_INTENSITY_API_URL: config.carbonIntensityApiUrl,
    DATABASE_URL: config.databaseUrl,
    SESSION_SECRET: config.sessionSecret,
  });
  return result.success
    ? []
    : [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
}
