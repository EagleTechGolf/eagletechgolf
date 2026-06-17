/**
 * Vercel server entry point — wraps server.js for Vercel @vercel/node runtime.
 * Vercel passes all requests through this single handler.
 */
const app = require('./server.js');
module.exports = app;