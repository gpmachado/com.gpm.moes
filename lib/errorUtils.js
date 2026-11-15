'use strict';

/**
 * True when a ZCL/Zigbee error means the device did not answer ("Could not reach device",
 * "Timeout") rather than an attribute/feature error.
 * @param {Error} err
 * @returns {boolean}
 */
function isDeviceUnreachable(err) {
  return /could not reach device|timeout/i.test(err?.message || '');
}

module.exports = { isDeviceUnreachable };
