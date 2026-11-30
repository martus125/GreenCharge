import app from './app.js';
import { env, validateEnvironment } from './config/env.js';

const invalid = validateEnvironment(env);
if (invalid.length) {
  console.error(`Invalid server configuration: ${invalid.join(', ')}`);
  process.exit(1);
}

app.listen(env.port, '0.0.0.0', () => {
  console.log(`GreenCharge API is running on port ${env.port}`);
});
