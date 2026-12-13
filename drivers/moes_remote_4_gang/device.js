'use strict';

// Moes / Tuya TS0044 4-button scene remote (_TZ3000_wkai4ga5).
// Driver seeded from JohanBendz/com.tuya.zigbee (MIT); button protocol confirmed
// via sniffer and cross-checked against zigbee2mqtt (fz.tuya_on_off_action).
// Assets (icon/images) © Johan Bendz, MIT.
//
// Each button = an endpoint (1..4). A press is an onOff (cluster 6)
// cluster-specific command 0xFD; the press type is byte frame[3]:
//   0 = single, 1 = double, 2 = long.
// Buttons are exposed by NUMBER (1..4), not physical position, because the
// physical layout varies between firmwares (see Johan issues #270 / #793).

const { ZigBeeDevice } = require('homey-zigbeedriver');
const { CLUSTER } = require('zigbee-clusters');
const { TimeServerBoundCluster } = require('../../lib/TimeCluster');
const { FrameMiddleware, FRAME_PRIORITY } = require('../../lib/FrameMiddleware');

const ACTION = { 0: 'single', 1: 'double', 2: 'long' };
const ACTION_LABEL = { single: '1 Click', double: '2 Clicks', long: 'Long Press' };
const IDLE_LABEL = 'Idle';
// Per-button tiles are momentary (revert to Idle); Last button/action/click stay sticky.
const IDLE_TIMEOUT_MS = 3_000;

class MoesRemote4Gang extends ZigBeeDevice {

  async onNodeInit({ zclNode }) {
    // The node's IEEE address next to the device id: ties a frame, a sniffer capture or a binding
    // error to the device. Homey gives it only on the node object (getData() holds a token).
    this.log(`[Node] ieee=${this.node?.ieeeAddress ?? '-'}`);

    // Battery level (powerConfiguration, batteryPercentageRemaining: ZCL 0-200 -> %).
    // Sleepy device: don't read on start, just parse the spontaneous reports.
    if (this.hasCapability('measure_battery')) {
      this.registerCapability('measure_battery', CLUSTER.POWER_CONFIGURATION, {
        report: 'batteryPercentageRemaining',
        reportParser: v => (typeof v === 'number' && v <= 200 ? Math.round(v / 2) : null), // 0xFF = unknown
        getOpts: { getOnStart: false },
      });
    }

    this._idleTimers = new Map();

    for (let ep = 1; ep <= 4; ep++) {
      const cap = `button${ep}_action`;
      if (this.hasCapability(cap) && this.getCapabilityValue(cap) == null) {
        this.setCapabilityValue(cap, IDLE_LABEL).catch(this.error);
      }
    }

    this._buttonTrigger = this.homey.flow.getDeviceTriggerCard('moes_remote_4_gang_button')
      .registerRunListener((args, state) => Number(args.button) === state.ep && args.action === state.pressType);

    try { zclNode.endpoints[1].bind('time', new TimeServerBoundCluster({ getTimeZone: () => this.homey.clock.getTimezone() })); } catch { /* best-effort: only silences binding_unavailable logs */ }

    // Intercept the button commands on cluster 6 through the node's FrameMiddleware,
    // swallowing them (return false) so zigbee-clusters doesn't also process them; every
    // other frame (battery reports on cluster 1, normal ZCL) continues down the chain.
    // Node-level id: a re-init replaces the handler instead of stacking one, and the handler
    // reaches the current device instance through the node, not the first instance's closure.
    const node = await this.homey.zigbee.getNode(this);
    node._moes4gDevice = this;
    FrameMiddleware.for(node).register('moes4g-buttons', FRAME_PRIORITY.CLUSTER_REPORT,
      (endpointId, clusterId, frame) => {
        if (clusterId !== 6) return undefined;
        node._moes4gDevice?._parseButton(endpointId, frame);
        return false;
      });
  }

  _parseButton(ep, frame) {
    // TS0044 emits the same press twice; the pair shares the ZCL transaction
    // sequence number (frame[1]). Skip an immediate repeat → one trigger per
    // press (fixes the double-fire reported in Johan issue #793).
    const tsn = frame[1];
    if (tsn === this._lastTsn) return;
    this._lastTsn = tsn;

    if (ep < 1 || ep > 4) return;
    this._applyButtonAction(ep, ACTION[frame[3]] ?? 'single');
  }

  /**
   * Fire the button trigger and update the Last button/action/click
   * capabilities, plus the per-button tile (which reverts to Idle after
   * IDLE_TIMEOUT_MS). Shared by real presses (_parseButton) and the
   * "Simulate button press" flow action.
   * @param {number} ep - 1..4
   * @param {'single'|'double'|'long'} pressType
   */
  _applyButtonAction(ep, pressType) {
    this._buttonTrigger.trigger(this, {}, { ep, pressType })
      .then(() => this.log('Button:', `${ep}-${pressType}`))
      .catch(err => this.error('Button trigger failed:', err));

    const label = ACTION_LABEL[pressType] ?? pressType;
    this.setCapabilityValue('last_button', ep).catch(this.error);
    this.setCapabilityValue('last_action', label).catch(this.error);
    this.setCapabilityValue(`button${ep}_action`, label).catch(this.error);

    const existingTimer = this._idleTimers.get(ep);
    if (existingTimer) this.homey.clearTimeout(existingTimer);
    this._idleTimers.set(ep, this.homey.setTimeout(() => {
      this.setCapabilityValue(`button${ep}_action`, IDLE_LABEL).catch(this.error);
    }, IDLE_TIMEOUT_MS));

    let tz = 'UTC';
    try {
      const result = this.homey.clock.getTimezone();
      if (typeof result === 'string' && result.length > 0) tz = result;
    } catch { /* use UTC fallback */ }
    const timestamp = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      dateStyle: 'short',
      timeStyle: 'medium',
    }).format(new Date());
    this.setCapabilityValue('last_click', timestamp).catch(this.error);
  }

  onDeleted() {
    if (this._idleTimers) {
      for (const timer of this._idleTimers.values()) this.homey.clearTimeout(timer);
    }
    this.log('Moes 4 Gang Wall Remote removed');
  }

}

module.exports = MoesRemote4Gang;
