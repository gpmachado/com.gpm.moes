'use strict';

const Homey = require('homey');
const { ZCL_DEBUG } = require('./lib/constants');
const { setupZclDebug } = require('./lib/zclDebug');

const { registerCustomClusters } = require('./lib/clusterRegistry');
registerCustomClusters();

// ZCL debug verbosity
// true  → verbose ZCL frame logging (useful during development / sniffing)
// false → silent (production)
// Flip ZCL_DEBUG in lib/constants.js instead of hunting across every device.js.
setupZclDebug(ZCL_DEBUG);

class MyMoesApp extends Homey.App {

  async onInit() {
    this.log('Moes initiating...');

    // Baseline for the settings-page "Rejoins" counter — only set once;
    // resetRejoinStats (api.js) moves it forward when the user resets.
    if (!this.homey.settings.get('rejoin_tracking_since')) {
      this.homey.settings.set('rejoin_tracking_since', Date.now());
    }
  }

};

module.exports = MyMoesApp;
