/* ============================================
   VenueFlow — Wait Time Prediction Engine
   Simplified M/M/c queueing model
   Predicts wait times with confidence scores
   ============================================ */

import { facilities } from '../data/stadium.js';

/**
 * WaitTimeEngine — predicts queue wait times for all facilities
 * using a simplified M/M/c queueing model.
 * 
 * Formula: waitTime = (queueLength / servers) × avgServiceTime
 * Adjusted by event phase multipliers and smoothed over time.
 */
export class WaitTimeEngine {
  constructor() {
    // Store recent predictions for confidence calculation
    this.predictionHistory = new Map();  // facilityId → Array<{time, predicted, actual}>
    this.maxHistory = 10;
  }

  /**
   * Calculate wait time for a single facility.
   * 
   * @param {string} facilityId - Facility ID
   * @param {number} queueLength - Current people in queue
   * @param {Object} phase - Current event phase
   * @returns {Object} { waitMinutes, confidence, trend, level }
   */
  predict(facilityId, queueLength, phase = {}) {
    const facility = facilities.find(f => f.id === facilityId);
    if (!facility) return { waitMinutes: 0, confidence: 50, trend: 'stable', level: 'low', waitDisplay: '< 1 min', queueLength: 0, servers: 0, facilityName: 'Unknown', facilityType: 'unknown', zone: '' };

    // Fast path: zero queue means zero wait — skip heavy computation
    if (queueLength <= 0) {
      this._recordPrediction(facilityId, 0);
      return {
        waitMinutes: 0, waitDisplay: '< 1 min', confidence: 95,
        trend: this._calculateTrend(facilityId, 0), level: 'low',
        queueLength: 0, servers: facility.servers,
        facilityName: facility.name, facilityType: facility.type, zone: facility.zone
      };
    }

    // Base wait time: (queue / servers) × service time per person
    // Guard: servers must be at least 1 to avoid division by zero
    const servers = Math.max(1, facility.servers);
    const baseWait = (queueLength / servers) * facility.avgServiceTime;

    // Phase multiplier — certain phases slow down service
    const phaseMultiplier = this._getPhaseMultiplier(facility.type, phase.id);

    // Final wait in minutes
    const waitSeconds = baseWait * phaseMultiplier;
    const waitMinutes = Math.max(0, waitSeconds / 60);

    // Calculate confidence based on prediction history stability
    const confidence = this._calculateConfidence(facilityId, waitMinutes);

    // Determine trend from recent predictions
    const trend = this._calculateTrend(facilityId, waitMinutes);

    // Store this prediction
    this._recordPrediction(facilityId, waitMinutes);

    // Classify wait level
    const level = this._classifyWait(waitMinutes, facility.type);

    return {
      waitMinutes: Math.round(waitMinutes * 10) / 10,
      waitDisplay: this._formatWait(waitMinutes),
      confidence: Math.round(confidence * 100),
      trend,
      level,
      queueLength,
      servers: facility.servers,
      facilityName: facility.name,
      facilityType: facility.type,
      zone: facility.zone
    };
  }

  /**
   * Predict wait times for all facilities.
   * @param {Object} queueLengths - Map of facilityId → queueLength
   * @param {Object} phase - Current event phase
   * @returns {Array} Sorted by wait time (longest first)
   */
  predictAll(queueLengths, phase = {}) {
    return facilities.map(f => {
      const queueLength = queueLengths[f.id] || 0;
      return this.predict(f.id, queueLength, phase);
    }).sort((a, b) => b.waitMinutes - a.waitMinutes);
  }

  /**
   * Get the best (shortest wait) facility of a given type.
   * @param {string} type - Facility type (food, restroom, gate)
   * @param {Object} queueLengths - Current queue lengths
   * @param {Object} phase - Current event phase
   * @returns {Object} Best facility prediction
   */
  getBest(type, queueLengths, phase = {}) {
    const predictions = facilities
      .filter(f => f.type === type)
      .map(f => this.predict(f.id, queueLengths[f.id] || 0, phase))
      .sort((a, b) => a.waitMinutes - b.waitMinutes);
    
    return predictions[0] || null;
  }

  /**
   * Phase-specific service time multiplier.
   * During halftime, food service is slower due to overwhelming demand.
   */
  _getPhaseMultiplier(facilityType, phaseId) {
    const multipliers = {
      food: {
        'pre-event': 0.9,
        'entry-rush': 1.0,
        'event-start': 0.8,
        'halftime': 1.4,      // Staff overwhelmed
        'second-half': 0.8,
        'exit-rush': 0.7,
        'post-event': 0.6
      },
      restroom: {
        'pre-event': 0.9,
        'entry-rush': 1.0,
        'event-start': 0.9,
        'halftime': 1.3,
        'second-half': 0.9,
        'exit-rush': 1.1,
        'post-event': 0.8
      },
      gate: {
        'pre-event': 1.0,
        'entry-rush': 1.5,    // Bag checks slow things down
        'event-start': 0.8,
        'halftime': 0.5,
        'second-half': 0.5,
        'exit-rush': 0.8,     // Exit is faster than entry
        'post-event': 0.6
      },
      merch: {
        'pre-event': 1.0,
        'halftime': 1.2,
        default: 1.0
      }
    };

    const typeMultipliers = multipliers[facilityType] || {};
    return typeMultipliers[phaseId] || typeMultipliers.default || 1.0;
  }

  /**
   * Calculate prediction confidence based on historical variance.
   * Formula: confidence = clamp(0.5, 1.0, 1 - CV)
   * where CV = coefficient of variation (stddev / mean)
   */
  _calculateConfidence(facilityId, currentPrediction) {
    const history = this.predictionHistory.get(facilityId);
    if (!history || history.length < 3) return 0.7;  // Default moderate confidence

    const values = history.map(h => h.predicted);
    values.push(currentPrediction);

    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    if (mean === 0) return 0.9;

    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
    const stddev = Math.sqrt(variance);
    const cv = stddev / mean;  // Coefficient of variation

    // Lower CV = more stable predictions = higher confidence
    return Math.max(0.5, Math.min(1.0, 1 - cv));
  }

  /**
   * Calculate trend from recent predictions.
   * Returns: 'up', 'down', or 'stable'
   */
  _calculateTrend(facilityId, currentPrediction) {
    const history = this.predictionHistory.get(facilityId);
    if (!history || history.length < 2) return 'stable';

    const recent = history.slice(-3).map(h => h.predicted);
    const avgRecent = recent.reduce((s, v) => s + v, 0) / recent.length;
    const diff = currentPrediction - avgRecent;

    if (diff > 0.5) return 'up';
    if (diff < -0.5) return 'down';
    return 'stable';
  }

  /**
   * Record a prediction for history tracking.
   */
  _recordPrediction(facilityId, predicted) {
    if (!this.predictionHistory.has(facilityId)) {
      this.predictionHistory.set(facilityId, []);
    }
    const history = this.predictionHistory.get(facilityId);
    history.push({ time: Date.now(), predicted });
    if (history.length > this.maxHistory) {
      history.shift();
    }
  }

  /**
   * Classify wait time severity.
   */
  _classifyWait(waitMinutes, facilityType) {
    // Different thresholds for different facility types
    const thresholds = {
      food: { low: 5, moderate: 12, high: 20 },
      restroom: { low: 3, moderate: 8, high: 15 },
      gate: { low: 2, moderate: 5, high: 10 },
      merch: { low: 5, moderate: 10, high: 20 }
    };

    const t = thresholds[facilityType] || thresholds.food;
    if (waitMinutes <= t.low) return 'low';
    if (waitMinutes <= t.moderate) return 'moderate';
    if (waitMinutes <= t.high) return 'high';
    return 'critical';
  }

  /**
   * Format wait time for display.
   */
  _formatWait(minutes) {
    if (minutes < 1) return '<1 min';
    if (minutes < 60) return `${Math.round(minutes)} min`;
    const hrs = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return `${hrs}h ${mins}m`;
  }
}
