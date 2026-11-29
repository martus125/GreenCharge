import app from './app.js';
import { env } from './config/env.js';

app.listen(env.port, '0.0.0.0', () => {
  console.log(`GreenCharge API is running on port ${env.port}`);
});
