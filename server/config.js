'use strict';

const DEFAULT_PORT = 8080;
const DEFAULT_API_KEY = 'DEMO_KEY';

/**
 * Read server settings from environment variables.
 * PORT defaults to 8080; TOKEN (the NASA API key) defaults to NASA's DEMO_KEY.
 */
function loadConfig(env = process.env) {
  const port = Number.parseInt(env.PORT, 10);
  return {
    port: Number.isInteger(port) && port > 0 ? port : DEFAULT_PORT,
    apiKey: env.TOKEN || DEFAULT_API_KEY,
  };
}

module.exports = { loadConfig, DEFAULT_PORT, DEFAULT_API_KEY };
