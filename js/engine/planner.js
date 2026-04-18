/* ============================================
   VenueFlow — Multi-Destination Planner
   Optimizes sequence of stops using TSP heuristic
   ============================================ */

import { zones } from '../data/stadium.js';
import { RoutingEngine } from './routing.js';

/**
 * PlannerEngine — optimizes the order of multiple destinations
 * to minimize total travel + wait time.
 * 
 * Uses nearest-neighbor TSP heuristic (greedy) for up to 5 destinations.
 * Considers both travel time and current queue wait times.
 */
export class PlannerEngine {
  constructor() {
    this.router = new RoutingEngine();
  }

  /**
   * Optimize visit order for multiple destinations.
   * 
   * @param {string} startZoneId - Starting location
   * @param {Array<string>} destinationIds - Zone IDs to visit
   * @param {Object} densities - Current zone densities
   * @param {Object} waitTimes - Current wait times {zoneId: minutes}
   * @param {Object} options - { accessible: boolean }
   * @returns {Object} { orderedStops, totalTime, savings, steps }
   */
  optimize(startZoneId, destinationIds, densities = {}, waitTimes = {}, options = {}) {
    // Edge case: no destinations
    if (!Array.isArray(destinationIds) || destinationIds.length === 0) {
      return { orderedStops: [], totalTime: 0, savings: 0, savingsPercent: 0, steps: [] };
    }

    // Filter out invalid zone IDs before processing
    const validDestinations = destinationIds.filter(id => zones.some(z => z.id === id));
    if (validDestinations.length === 0) {
      return { orderedStops: [], totalTime: 0, savings: 0, savingsPercent: 0, steps: [], warnings: ['No valid destinations provided.'] };
    }

    if (validDestinations.length === 1) {
      const route = this.router.findRoute(startZoneId, validDestinations[0], densities, options);
      const wait = waitTimes[validDestinations[0]] || 0;
      const zone = zones.find(z => z.id === validDestinations[0]);
      return {
        orderedStops: [{
          zoneId: validDestinations[0],
          zoneName: zone?.name || validDestinations[0],
          zoneType: zone?.type || 'unknown',
          travelTime: route.totalTime,
          waitTime: wait,
          totalTime: route.totalTime + wait * 60,
          route
        }],
        totalTime: route.totalTime + wait * 60,
        savings: 0,
        savingsPercent: 0,
        steps: route.steps
      };
    }

    // Calculate naive order total time (user's original sequence)
    const naiveTime = this._calculateSequenceTime(startZoneId, validDestinations, densities, waitTimes, options);

    // Optimize using nearest-neighbor heuristic
    const optimized = this._nearestNeighborTSP(startZoneId, validDestinations, densities, waitTimes, options);

    // Calculate savings
    const savings = Math.max(0, naiveTime - optimized.totalTime);

    return {
      ...optimized,
      savings,
      naiveTime,
      savingsPercent: naiveTime > 0 ? Math.round((savings / naiveTime) * 100) : 0
    };
  }

  /**
   * Nearest-neighbor TSP heuristic.
   * Greedy: always visit the "cheapest" next destination.
   * Cost = travel time + wait time at destination.
   */
  _nearestNeighborTSP(startZoneId, destinationIds, densities, waitTimes, options) {
    const unvisited = [...destinationIds];
    const orderedStops = [];
    let currentZone = startZoneId;
    let totalTime = 0;

    while (unvisited.length > 0) {
      let bestIdx = -1;
      let bestCost = Infinity;
      let bestRoute = null;

      // Find nearest unvisited destination
      for (let i = 0; i < unvisited.length; i++) {
        const destId = unvisited[i];
        const route = this.router.findRoute(currentZone, destId, densities, options);
        const wait = (waitTimes[destId] || 0) * 60;  // Convert minutes to seconds
        const cost = route.totalTime + wait;

        if (cost < bestCost) {
          bestCost = cost;
          bestIdx = i;
          bestRoute = route;
        }
      }

      if (bestIdx === -1) break;

      const destId = unvisited.splice(bestIdx, 1)[0];
      const zone = zones.find(z => z.id === destId);
      const wait = waitTimes[destId] || 0;

      orderedStops.push({
        zoneId: destId,
        zoneName: zone?.name || destId,
        zoneType: zone?.type || 'unknown',
        travelTime: bestRoute.totalTime,
        waitTime: wait,
        totalTime: bestRoute.totalTime + wait * 60,
        route: bestRoute
      });

      totalTime += bestRoute.totalTime + wait * 60;
      currentZone = destId;
    }

    return { orderedStops, totalTime };
  }

  /**
   * Calculate total time for a fixed sequence of destinations.
   */
  _calculateSequenceTime(startZoneId, destinationIds, densities, waitTimes, options) {
    let total = 0;
    let current = startZoneId;

    for (const destId of destinationIds) {
      const route = this.router.findRoute(current, destId, densities, options);
      const wait = (waitTimes[destId] || 0) * 60;
      total += route.totalTime + wait;
      current = destId;
    }

    return total;
  }

  /**
   * Suggest the best single destination of a type.
   * Considers both distance and wait time.
   * 
   * @param {string} fromZoneId - Starting zone
   * @param {string} type - Zone type (food, restroom, etc.)
   * @param {Object} densities - Current densities
   * @param {Object} waitTimes - Current wait times
   * @param {Object} options - { accessible }
   * @returns {Object} Best destination suggestion
   */
  suggestBest(fromZoneId, type, densities, waitTimes, options = {}) {
    const candidates = zones.filter(z => z.type === type);
    let best = null;
    let bestScore = Infinity;

    candidates.forEach(zone => {
      const route = this.router.findRoute(fromZoneId, zone.id, densities, options);
      const wait = (waitTimes[zone.id] || 0) * 60;
      
      // Score = travel time + wait time + congestion penalty
      const congestionPenalty = (densities[zone.id] || 0) * 120;  // Up to 2 min penalty
      const score = route.totalTime + wait + congestionPenalty;

      if (score < bestScore) {
        bestScore = score;
        best = {
          zone,
          route,
          waitTime: waitTimes[zone.id] || 0,
          totalTime: route.totalTime + wait,
          score
        };
      }
    });

    return best;
  }
}
