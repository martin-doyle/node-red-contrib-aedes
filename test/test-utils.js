/* eslint no-console: ["error", { allow: ["log", "warn", "error"] }] */

/**
 * Logs detailed error information including AggregateError support.
 * Useful for debugging Node-RED and MQTT client errors in tests.
 */
function logError (err) {
  if (err instanceof AggregateError) {
    console.error('AggregateError:', err.message);
    console.error('Name:', err.name);
    console.error('Errors:', err.errors);
  } else {
    console.error('Error:', err.message || err.toString());
  }
}

/**
 * Returns an 'error' listener for an mqtt.js client that logs like logError,
 * except while the client is disconnecting on purpose (client.end()).
 *
 * aedes answers DISCONNECT with conn.destroy(). Over TLS the client is still
 * running its close handshake at that moment and may get a TCP reset
 * (ECONNRESET). That error is part of our own, intended shutdown and says
 * nothing about the broker, so it is not logged.
 */
function logClientError (client) {
  return function (err) {
    if (client.disconnecting) return;
    logError(err);
  };
}

module.exports = { logError, logClientError };
