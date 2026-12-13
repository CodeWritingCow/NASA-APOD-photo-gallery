'use strict';

const path = require('node:path');
const { createApp } = require('./server/app');
const { loadConfig } = require('./server/config');

const { port, apiKey } = loadConfig();
const staticDir = path.join(__dirname, 'dist', 'nasa-apod', 'browser');

createApp({ apiKey, staticDir }).listen(port, () => console.log(`App is running on port: ${port}`));
