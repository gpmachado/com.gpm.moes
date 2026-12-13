'use strict';

/**
 * @file ManuSpecificTuya2Cluster.js
 * @description Tuya manufacturer cluster 0xE002 of the TS0225 mmWave radar. Name and attribute ids
 * follow zigbee-herdsman-converters (manuSpecificTuya2; TS0225 mapping in devices/linptech.ts).
 */

const { Cluster, ZCLDataTypes } = require('zigbee-clusters');

const ATTRIBUTES = {
  presenceKeepTime: { id: 0xE001, type: ZCLDataTypes.uint16 },
  motionSensitivity: { id: 0xE004, type: ZCLDataTypes.uint8 },
  staticSensitivity: { id: 0xE005, type: ZCLDataTypes.uint8 },
  // Device reports this as bool (type 0x10), not uint8 — confirmed via
  // sniffer: writing as uint8 gets INVALID_DATA_TYPE back even though the
  // device applies the change anyway (lenient parsing on its end).
  ledIndicator: { id: 0xE009, type: ZCLDataTypes.bool },
  targetDistance: { id: 0xE00A, type: ZCLDataTypes.uint16 },
  motionDetectionDistance: { id: 0xE00B, type: ZCLDataTypes.uint16 },
};

const COMMANDS = {};

class ManuSpecificTuya2Cluster extends Cluster {

  static get ID() {
    return 0xE002;
  }

  static get NAME() {
    return 'manuSpecificTuya2';
  }

  static get ATTRIBUTES() {
    return ATTRIBUTES;
  }

  static get COMMANDS() {
    return COMMANDS;
  }

}

module.exports = ManuSpecificTuya2Cluster;
