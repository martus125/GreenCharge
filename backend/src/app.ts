import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import apiRoutes from './routes/api.routes.js';
import healthRoutes from './routes/health.routes.js';

import { env } from './config/env.js';

import { errorMiddleware } from './middleware/error.middleware.js';
import { notFoundMiddleware } from './middleware/not-found.middleware.js';
import { apiRateLimiter } from './middleware/rate-limit.middleware.js';

const app = express();

// Reverse proxy configuration
app.set('trust proxy', env.trustProxyHops || false);

// Security configuration
app.disable('x-powered-by');

app.use(helmet());

app.use(
  cors({
    origin: env.frontendUrl,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

// Infrastructure routes
app.use('/api/health', healthRoutes);

// Request processing
app.use('/api', apiRateLimiter);

app.use(
  express.json({
    limit: '16kb',
  }),
);

// Versioned business API routes
app.use('/api/v1', apiRoutes);

// Error handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
