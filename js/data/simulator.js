/* ============================================
   VenueFlow — Real-time Simulator
   Generates mock crowd data using random walks
   Models event phases and peak scenarios
   ============================================ */

import { zones, facilities } from './stadium.js';

/**
 * Event phases define the crowd behavior pattern throughout an event.
 * Each phase has a name, base crowd multiplier, and typical duration.
 */
export const EVENT_PHASES = [
  { id: 'pre-event',    name: 'Pre-Event',    multiplier: 0.3, duration: 30 },
  { id: 'entry-rush',   name: 'Entry Rush',   multiplier: 0.7, duration: 15 },
  { id: 'event-start',  name: 'Event Live',   multiplier: 0.5, duration: 40 },
  { id: 'halftime',     name: 'Halftime',     multiplier: 0.8, duration: 20 },
  { id: 'second-half',  name: 'Second Half',  multiplier: 0.45,duration: 40 },
  { id: 'exit-rush',    name: 'Exit Rush',    multiplier: 0.9, duration: 20 },
  { id: 'post-event',   name: 'Post-Event',   multiplier: 0.2, duration: 30 }
];

/**
 * Zone-type bias: certain zone types are busier during certain phases.
 * Values multiply the base density for that zone type during a phase.
 */
const PHASE_ZONE_BIAS = {
  'pre-event':   { gate: 2.0, concourse: 1.5, stand: 0.3, food: 1.2, restroom: 0.8, merch: 1.5, vip: 0.5 },
  'entry-rush':  { gate: 2.5, concourse: 2.0, stand: 0.8, food: 0.6, restroom: 0.5, merch: 0.8, vip: 1.0 },
  'event-start': { gate: 0.3, concourse: 0.4, stand: 1.8, food: 0.3, restroom: 0.4, merch: 0.2, vip: 1.5 },
  'halftime':    { gate: 0.2, concourse: 1.5, stand: 0.6, food: 2.5, restroom: 2.2, merch: 1.0, vip: 1.2 },
  'second-half': { gate: 0.2, concourse: 0.4, stand: 1.7, food: 0.3, restroom: 0.3, merch: 0.2, vip: 1.5 },
  'exit-rush':   { gate: 2.5, concourse: 2.2, stand: 0.5, food: 0.2, restroom: 0.3, merch: 0.3, vip: 0.8 },
  'post-event':  { gate: 1.5, concourse: 0.8, stand: 0.1, food: 0.1, restroom: 0.2, merch: 0.2, vip: 0.3 }
};

/**
 * Simulator class — manages all mock real-time data.
 */
export class Simulator {
  constructor() {
    // Current density per zone (0.0 to 1.0)
    this.densities = new Map();
    
    // Historical density data (rolling window for trend analysis)
    this.history = new Map();        // Map<zoneId, Array<{time, density}>>
    this.historyMaxLength = 20;      // Keep last 20 readings (~60 seconds at 3s interval)
    
    // Queue lengths per facility
    this.queueLengths = new Map();
    
    // Current event phase
    this.currentPhaseIndex = 0;
    this.phaseTimer = 0;             // Ticks within current phase
    this.phaseDuration = EVENT_PHASES[0].duration;
    
    // Peak mode flag (simulates rush scenario)
    this.peakMode = false;
    
    // Tick counter
    this.tickCount = 0;
    
    // Callbacks for data updates
    this.onUpdate = null;
    this.onPhaseChange = null;
    this.onAlert = null;
    
    // Interval handle
    this._interval = null;
    
    this._initialize();
  }

  /**
   * Initialize all zones with baseline densities.
   */
  _initialize() {
    zones.forEach(zone => {
      // Start with low random density
      const baseDensity = 0.1 + Math.random() * 0.15;
      this.densities.set(zone.id, baseDensity);
      this.history.set(zone.id, [{ time: Date.now(), density: baseDensity }]);
    });

    // Initialize queue lengths
    facilities.forEach(facility => {
      this.queueLengths.set(facility.id, Math.floor(Math.random() * 5));
    });
  }

  /**
   * Start the simulation loop.
   * @param {number} intervalMs - Update interval in milliseconds (default 3000)
   */
  start(intervalMs = 3000) {
    if (this._interval) return;
    // Guard: clamp interval to sensible bounds (500ms – 30s)
    const safeInterval = Math.max(500, Math.min(30000, intervalMs));
    this._interval = setInterval(() => this._tick(), safeInterval);
    // Run first tick immediately
    this._tick();
  }

  /**
   * Stop the simulation.
   */
  stop() {
    if (this._interval) {
      clearInterval(this._interval);
      this._interval = null;
    }
  }

  /**
   * Full cleanup — stops simulation and releases references.
   * Call this when the app is being torn down.
   */
  destroy() {
    this.stop();
    this.onUpdate = null;
    this.onPhaseChange = null;
    this.onAlert = null;
    this.densities.clear();
    this.history.clear();
    this.queueLengths.clear();
  }

  /**
   * Reset simulation to initial state without stopping.
   */
  reset() {
    this.currentPhaseIndex = 0;
    this.phaseTimer = 0;
    this.phaseDuration = EVENT_PHASES[0].duration;
    this.tickCount = 0;
    this.peakMode = false;
    this._initialize();
  }

  /**
   * Toggle peak mode on/off.
   */
  togglePeakMode() {
    this.peakMode = !this.peakMode;
    return this.peakMode;
  }

  /**
   * Get current event phase info.
   */
  getCurrentPhase() {
    return EVENT_PHASES[this.currentPhaseIndex];
  }

  /**
   * Get density for a specific zone.
   */
  getDensity(zoneId) {
    return this.densities.get(zoneId) || 0;
  }

  /**
   * Get all densities as a plain object.
   */
  getAllDensities() {
    const result = {};
    this.densities.forEach((val, key) => {
      result[key] = val;
    });
    return result;
  }

  /**
   * Get density history for a zone.
   */
  getHistory(zoneId) {
    return this.history.get(zoneId) || [];
  }

  /**
   * Get queue length for a facility.
   */
  getQueueLength(facilityId) {
    return this.queueLengths.get(facilityId) || 0;
  }

  /**
   * Get all queue lengths as plain object.
   */
  getAllQueueLengths() {
    const result = {};
    this.queueLengths.forEach((val, key) => {
      result[key] = val;
    });
    return result;
  }

  /**
   * Calculate density trend for a zone over recent history.
   * Returns: positive = increasing, negative = decreasing
   */
  getDensityTrend(zoneId) {
    const hist = this.history.get(zoneId);
    if (!hist || hist.length < 3) return 0;
    
    // Compare average of last 3 readings vs previous 3
    const recent = hist.slice(-3);
    const previous = hist.slice(-6, -3);
    
    if (previous.length === 0) return 0;
    
    const recentAvg = recent.reduce((s, h) => s + (h.density || 0), 0) / recent.length;
    const prevAvg = previous.reduce((s, h) => s + (h.density || 0), 0) / previous.length;
    
    // Guard against NaN from corrupted history entries
    if (!isFinite(recentAvg) || !isFinite(prevAvg)) return 0;
    
    return recentAvg - prevAvg;
  }

  /**
   * Get density level label for a zone.
   */
  getDensityLevel(zoneId) {
    const d = this.getDensity(zoneId);
    if (d < 0.3) return 'low';
    if (d < 0.55) return 'moderate';
    if (d < 0.75) return 'high';
    return 'critical';
  }

  /**
   * Main simulation tick — runs every interval.
   */
  _tick() {
    this.tickCount++;
    const phase = this.getCurrentPhase();
    
    // Update event phase
    this.phaseTimer++;
    // Advance phase every ~(duration/3) ticks to keep demo moving
    const ticksPerPhase = Math.max(5, Math.floor(this.phaseDuration / 3));
    if (this.phaseTimer >= ticksPerPhase) {
      this._advancePhase();
    }

    // Update zone densities
    this._updateDensities(phase);
    
    // Update queue lengths
    this._updateQueues(phase);
    
    // Fire callback
    if (this.onUpdate) {
      this.onUpdate({
        densities: this.getAllDensities(),
        queues: this.getAllQueueLengths(),
        phase: phase,
        tick: this.tickCount,
        peakMode: this.peakMode
      });
    }
  }

  /**
   * Update zone densities using random walk with phase bias.
   */
  _updateDensities(phase) {
    const phaseBias = PHASE_ZONE_BIAS[phase.id] || {};

    zones.forEach(zone => {
      if (zone.type === 'field') {
        this.densities.set(zone.id, 0);
        return;
      }

      const current = this.densities.get(zone.id);
      
      // Target density = phase multiplier × zone type bias
      const typeBias = phaseBias[zone.type] || 1.0;
      let target = phase.multiplier * typeBias;
      
      // Peak mode amplifies everything
      if (this.peakMode) {
        target = Math.min(1.0, target * 1.5);
      }

      // Random walk towards target with noise
      const noise = (Math.random() - 0.5) * 0.08;
      const drift = (target - current) * 0.15;  // Gentle pull toward target
      let newDensity = current + drift + noise;
      
      // Clamp between 0.02 and 0.98
      newDensity = Math.max(0.02, Math.min(0.98, newDensity));
      
      this.densities.set(zone.id, newDensity);
      
      // Update history
      const hist = this.history.get(zone.id);
      hist.push({ time: Date.now(), density: newDensity });
      if (hist.length > this.historyMaxLength) {
        hist.shift();
      }
    });
  }

  /**
   * Update facility queue lengths based on zone density and phase.
   */
  _updateQueues(phase) {
    facilities.forEach(facility => {
      const zoneDensity = this.getDensity(facility.zone);
      const current = this.queueLengths.get(facility.id);
      
      // Base queue driven by zone density and facility capacity
      let targetQueue;
      if (facility.type === 'food') {
        // Food queues spike during halftime
        const foodMultiplier = phase.id === 'halftime' ? 3.0 : 
                               phase.id === 'pre-event' ? 1.5 : 0.8;
        targetQueue = Math.floor(zoneDensity * 30 * foodMultiplier);
      } else if (facility.type === 'restroom') {
        // Restroom queues spike during halftime
        const restMultiplier = phase.id === 'halftime' ? 2.5 : 1.0;
        targetQueue = Math.floor(zoneDensity * 20 * restMultiplier);
      } else if (facility.type === 'gate') {
        // Gate queues spike during entry and exit
        const gateMultiplier = (phase.id === 'entry-rush' || phase.id === 'exit-rush') ? 3.0 : 0.3;
        targetQueue = Math.floor(zoneDensity * 40 * gateMultiplier);
      } else {
        targetQueue = Math.floor(zoneDensity * 15);
      }

      if (this.peakMode) {
        targetQueue = Math.floor(targetQueue * 1.5);
      }

      // Smooth transition with randomness
      const noise = Math.floor((Math.random() - 0.4) * 4);
      const drift = Math.sign(targetQueue - current) * Math.ceil(Math.abs(targetQueue - current) * 0.3);
      let newQueue = current + drift + noise;
      newQueue = Math.max(0, Math.min(80, newQueue));
      
      this.queueLengths.set(facility.id, newQueue);
    });
  }

  /**
   * Advance to the next event phase.
   */
  _advancePhase() {
    this.phaseTimer = 0;
    this.currentPhaseIndex = (this.currentPhaseIndex + 1) % EVENT_PHASES.length;
    this.phaseDuration = EVENT_PHASES[this.currentPhaseIndex].duration;
    
    if (this.onPhaseChange) {
      this.onPhaseChange(this.getCurrentPhase());
    }
  }
}
