/* ============================================
   VenueFlow — Predictive Alert Engine
   Detects congestion trends and warns users
   before zones become critically crowded
   ============================================ */

import { zones } from '../data/stadium.js';

/**
 * Alert severity levels.
 */
export const ALERT_LEVELS = {
  INFO: 'info',
  WARNING: 'warning',
  CRITICAL: 'critical',
  SUCCESS: 'success'
};

/**
 * AlertEngine — monitors density trends and generates predictive alerts.
 * 
 * Core logic:
 * - Watches density rate-of-change over a sliding window
 * - Triggers when: Δdensity > threshold AND currentDensity > 0.5
 * - Predicts time to critical based on trend extrapolation
 * - Auto-resolves alerts when conditions improve
 */
export class AlertEngine {
  constructor() {
    this.activeAlerts = new Map();  // alertId → alert object
    this.alertHistory = [];         // All generated alerts (for display)
    this.alertIdCounter = 0;
    this.onNewAlert = null;         // Callback for new alerts
    this.onResolveAlert = null;     // Callback for resolved alerts

    // Tuning parameters
    this.TREND_THRESHOLD = 0.12;    // Min density change over window to trigger
    this.MIN_DENSITY = 0.45;        // Don't alert if zone is below this
    this.CRITICAL_DENSITY = 0.75;   // Critical threshold
    this.RESOLVE_DENSITY = 0.40;    // Auto-resolve when density drops below this
  }

  /**
   * Analyze current data and generate/resolve alerts.
   * Called on every simulation tick.
   * 
   * @param {Object} densities - Current zone densities
   * @param {Object} simulator - Simulator instance (for history access)
   * @param {Object} phase - Current event phase
   * @returns {Array} Active alerts
   */
  analyze(densities, simulator, phase) {
    zones.forEach(zone => {
      if (zone.type === 'field') return;

      const density = densities[zone.id] || 0;
      const trend = simulator.getDensityTrend(zone.id);
      const existingAlert = this._findAlertForZone(zone.id);

      // Check if we should resolve an existing alert
      if (existingAlert && density < this.RESOLVE_DENSITY) {
        this._resolveAlert(existingAlert.id, zone);
        return;
      }

      // Check for new alert conditions
      if (!existingAlert || existingAlert.level !== this._getAlertLevel(density, trend)) {
        if (density >= this.CRITICAL_DENSITY) {
          this._createOrUpdateAlert(zone, density, trend, ALERT_LEVELS.CRITICAL, phase);
        } else if (density >= this.MIN_DENSITY && trend > this.TREND_THRESHOLD) {
          this._createOrUpdateAlert(zone, density, trend, ALERT_LEVELS.WARNING, phase);
        } else if (density >= this.MIN_DENSITY && trend > this.TREND_THRESHOLD * 0.5) {
          this._createOrUpdateAlert(zone, density, trend, ALERT_LEVELS.INFO, phase);
        }
      }
    });

    return this.getActiveAlerts();
  }

  /**
   * Create or update an alert for a zone.
   */
  _createOrUpdateAlert(zone, density, trend, level, phase) {
    const existingAlert = this._findAlertForZone(zone.id);
    
    // Calculate estimated time to critical (if not already critical)
    const timeToCritical = this._estimateTimeToCritical(density, trend);
    
    // Generate recommendation
    const recommendation = this._generateRecommendation(zone, density, trend, level, phase);

    if (existingAlert) {
      // Update existing alert
      existingAlert.level = level;
      existingAlert.density = density;
      existingAlert.trend = trend;
      existingAlert.timeToCritical = timeToCritical;
      existingAlert.recommendation = recommendation;
      existingAlert.updatedAt = Date.now();
      existingAlert.title = this._getAlertTitle(level, zone);
      existingAlert.message = this._getAlertMessage(level, zone, density, timeToCritical);
    } else {
      // Create new alert
      const alert = {
        id: `alert-${++this.alertIdCounter}`,
        zoneId: zone.id,
        zoneName: zone.name,
        level,
        density,
        trend,
        timeToCritical,
        recommendation,
        title: this._getAlertTitle(level, zone),
        message: this._getAlertMessage(level, zone, density, timeToCritical),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        resolved: false
      };

      this.activeAlerts.set(alert.id, alert);
      this.alertHistory.unshift(alert);
      
      // Keep history manageable
      if (this.alertHistory.length > 50) {
        this.alertHistory = this.alertHistory.slice(0, 50);
      }

      if (this.onNewAlert) {
        this.onNewAlert(alert);
      }
    }
  }

  /**
   * Resolve an alert (conditions improved).
   */
  _resolveAlert(alertId, zone) {
    const alert = this.activeAlerts.get(alertId);
    if (!alert) return;

    alert.resolved = true;
    alert.resolvedAt = Date.now();
    this.activeAlerts.delete(alertId);

    // Add resolution to history
    const resolution = {
      id: `alert-${++this.alertIdCounter}`,
      zoneId: zone.id,
      zoneName: zone.name,
      level: ALERT_LEVELS.SUCCESS,
      title: `${zone.name} cleared`,
      message: `Congestion has eased in ${zone.name}. Good time to pass through!`,
      recommendation: `${zone.name} is now at comfortable levels.`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      resolved: false,
      autoExpire: Date.now() + 15000  // Auto-expire success alerts after 15s
    };

    this.alertHistory.unshift(resolution);
    
    if (this.onResolveAlert) {
      this.onResolveAlert(alert);
    }
  }

  /**
   * Estimate seconds until zone reaches critical density.
   * Uses linear extrapolation from current trend.
   */
  _estimateTimeToCritical(density, trend) {
    if (density >= this.CRITICAL_DENSITY) return 0;
    if (trend <= 0) return null;  // Not heading toward critical

    // Each trend unit represents density change per ~3 seconds
    const densityGap = this.CRITICAL_DENSITY - density;
    const ticksToReach = densityGap / trend;
    const secondsToReach = ticksToReach * 3;  // 3s per tick

    return Math.round(Math.max(0, secondsToReach));
  }

  /**
   * Generate a human-readable recommendation.
   */
  _generateRecommendation(zone, density, trend, level, phase) {
    if (level === ALERT_LEVELS.CRITICAL) {
      if (zone.type === 'gate') {
        return `Try an alternate gate. Current density: ${Math.round(density * 100)}%.`;
      }
      return `Avoid ${zone.name} if possible. Consider waiting 2-3 minutes for crowd to clear.`;
    }

    if (level === ALERT_LEVELS.WARNING) {
      const timeToCrit = this._estimateTimeToCritical(density, trend);
      if (timeToCrit && timeToCrit < 60) {
        return `Leave ${zone.name} within the next minute to avoid peak congestion.`;
      }
      return `${zone.name} is getting busy. Consider moving in the next 2 minutes.`;
    }

    return `${zone.name} traffic is increasing. No action needed yet.`;
  }

  /**
   * Get alert title based on severity.
   */
  _getAlertTitle(level, zone) {
    switch (level) {
      case ALERT_LEVELS.CRITICAL:
        return `🔴 ${zone.name} — Critical Congestion`;
      case ALERT_LEVELS.WARNING:
        return `🟡 ${zone.name} — Congestion Building`;
      case ALERT_LEVELS.INFO:
        return `🔵 ${zone.name} — Traffic Increasing`;
      case ALERT_LEVELS.SUCCESS:
        return `🟢 ${zone.name} — Congestion Cleared`;
      default:
        return `${zone.name} — Status Update`;
    }
  }

  /**
   * Get detailed alert message.
   */
  _getAlertMessage(level, zone, density, timeToCritical) {
    const pct = Math.round(density * 100);

    switch (level) {
      case ALERT_LEVELS.CRITICAL:
        return `${zone.name} has reached ${pct}% capacity. Major delays expected.`;
      case ALERT_LEVELS.WARNING:
        if (timeToCritical) {
          return `${zone.name} at ${pct}% and rising. May reach critical in ~${Math.round(timeToCritical / 60)} min.`;
        }
        return `${zone.name} at ${pct}% capacity. Congestion expected to increase.`;
      case ALERT_LEVELS.INFO:
        return `${zone.name} now at ${pct}%. Monitor if you plan to pass through.`;
      default:
        return `${zone.name} is at ${pct}% capacity.`;
    }
  }

  /**
   * Determine alert level from density and trend.
   */
  _getAlertLevel(density, trend) {
    if (density >= this.CRITICAL_DENSITY) return ALERT_LEVELS.CRITICAL;
    if (density >= this.MIN_DENSITY && trend > this.TREND_THRESHOLD) return ALERT_LEVELS.WARNING;
    if (density >= this.MIN_DENSITY) return ALERT_LEVELS.INFO;
    return null;
  }

  /**
   * Find existing alert for a zone.
   */
  _findAlertForZone(zoneId) {
    for (const [, alert] of this.activeAlerts) {
      if (alert.zoneId === zoneId) return alert;
    }
    return null;
  }

  /**
   * Get all active (non-resolved) alerts.
   */
  getActiveAlerts() {
    // Clean up expired success alerts
    const now = Date.now();
    this.alertHistory = this.alertHistory.filter(a => !a.autoExpire || a.autoExpire > now);

    const alerts = Array.from(this.activeAlerts.values());
    
    // Also include recent success messages
    const recentSuccess = this.alertHistory.filter(
      a => a.level === ALERT_LEVELS.SUCCESS && (!a.autoExpire || a.autoExpire > now)
    );

    return [...alerts, ...recentSuccess].sort((a, b) => {
      const levelOrder = { critical: 0, warning: 1, info: 2, success: 3 };
      return (levelOrder[a.level] || 4) - (levelOrder[b.level] || 4);
    });
  }

  /**
   * Get count of active alerts by severity.
   */
  getAlertCounts() {
    const alerts = this.getActiveAlerts();
    return {
      total: alerts.length,
      critical: alerts.filter(a => a.level === ALERT_LEVELS.CRITICAL).length,
      warning: alerts.filter(a => a.level === ALERT_LEVELS.WARNING).length,
      info: alerts.filter(a => a.level === ALERT_LEVELS.INFO).length,
      success: alerts.filter(a => a.level === ALERT_LEVELS.SUCCESS).length
    };
  }

  /**
   * Dismiss an alert manually.
   */
  dismissAlert(alertId) {
    this.activeAlerts.delete(alertId);
    this.alertHistory = this.alertHistory.filter(a => a.id !== alertId);
  }

  /**
   * Get the best time to move through a zone based on trend prediction.
   * Returns recommendation for the "best time to move" feature.
   */
  getBestTimeToMove(zoneId, simulator) {
    const density = simulator.getDensity(zoneId);
    const trend = simulator.getDensityTrend(zoneId);
    const zone = zones.find(z => z.id === zoneId);

    if (density < 0.3) {
      return {
        recommendation: 'now',
        message: `${zone?.name || zoneId} is clear right now. Go ahead!`,
        confidence: 90
      };
    }

    if (trend < -0.05) {
      // Density is falling
      const minutesUntilLow = Math.max(1, Math.round(((density - 0.3) / Math.abs(trend)) * 3 / 60));
      return {
        recommendation: `${minutesUntilLow} min`,
        message: `Crowds are clearing. Wait ~${minutesUntilLow} min for best conditions.`,
        confidence: 75
      };
    }

    if (trend > 0.05) {
      // Density is rising — go now before it gets worse
      return {
        recommendation: 'now',
        message: `Congestion is rising. Move now before it gets worse!`,
        confidence: 80
      };
    }

    // Stable
    if (density < 0.55) {
      return {
        recommendation: 'now',
        message: `${zone?.name || zoneId} is at moderate levels. Safe to go now.`,
        confidence: 70
      };
    }

    return {
      recommendation: 'wait',
      message: `${zone?.name || zoneId} is busy and stable. Wait for crowd to shift.`,
      confidence: 60
    };
  }
}
