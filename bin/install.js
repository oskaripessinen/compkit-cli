#!/usr/bin/env node
"use strict";
try {
  require('../dist/cli.js');
} catch (err) {
  console.error('Failed to run compiled CLI. Did you run `npm run build`?');
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
}
