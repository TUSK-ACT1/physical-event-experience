/* ============================================
   VenueFlow — Smart Routing Engine
   Congestion-weighted Dijkstra pathfinding
   Avoids shortest path; finds fastest path
   ============================================ */

import { zones, buildAdjacencyList } from '../data/stadium.js';

/**
 * RoutingEngine — finds optimal paths through the stadium
 * based on real-time congestion data.
 * 
 * Key insight: edge weight = baseTime × (1 + CONGESTION_FACTOR × density²)
 * The quadratic density factor means congestion grows exponentially
 * above ~70% density, making the router strongly avoid crowded areas.
 */
export class RoutingEngine {
  constructor() {
    this.adjacencyList = buildAdjacencyList();
    this.CONGESTION_FACTOR = 2.5;  // How much congestion multiplies travel time
    
    // Pre-build zone lookup map for O(1) access instead of O(n) find() calls
    this._zoneMap = new Map();
    zones.forEach(z => this._zoneMap.set(z.id, z));
  }

  /** Get zone by ID in O(1). Returns undefined if not found. */
  _getZone(id) {
    return this._zoneMap.get(id);
  }

  /**
   * Find the optimal route between two zones.
   * 
   * @param {string} fromId - Starting zone ID
   * @param {string} toId - Destination zone ID
   * @param {Object} densities - Current zone densities {zoneId: 0-1}
   * @param {Object} options - { accessible: boolean }
   * @returns {Object} { path, totalTime, steps, warnings }
   */
  findRoute(fromId, toId, densities = {}, options = {}) {
    const { accessible = false } = options;
    
    // Validate zone IDs exist
    if (!this._getZone(fromId) || !this._getZone(toId)) {
      return { path: [], totalTime: Infinity, steps: [], warnings: ['Invalid zone ID provided.'] };
    }
    
    if (fromId === toId) {
      return { path: [fromId], totalTime: 0, steps: [], warnings: [] };
    }

    // Dijkstra's algorithm with congestion-weighted edges
    const dist = new Map();     // Shortest distance to each node
    const prev = new Map();     // Previous node in optimal path
    const prevEdge = new Map(); // Edge used to reach each node
    const visited = new Set();
    
    // Priority queue (simple array-based for small graph)
    const pq = [];

    // Initialize
    zones.forEach(z => dist.set(z.id, Infinity));
    dist.set(fromId, 0);
    pq.push({ id: fromId, dist: 0 });

    while (pq.length > 0) {
      // Extract minimum
      pq.sort((a, b) => a.dist - b.dist);
      const current = pq.shift();
      
      if (visited.has(current.id)) continue;
      visited.add(current.id);

      // Found destination
      if (current.id === toId) break;

      // Explore neighbors
      const neighbors = this.adjacencyList.get(current.id) || [];
      for (const edge of neighbors) {
        // Skip stairs in accessibility mode
        if (accessible && edge.stairs) continue;
        
        if (visited.has(edge.to)) continue;

        // Calculate congestion-weighted edge cost
        const weight = this._calculateEdgeWeight(edge, densities);
        const newDist = dist.get(current.id) + weight;

        if (newDist < dist.get(edge.to)) {
          dist.set(edge.to, newDist);
          prev.set(edge.to, current.id);
          prevEdge.set(edge.to, edge);
          pq.push({ id: edge.to, dist: newDist });
        }
      }
    }

    // Reconstruct path
    if (dist.get(toId) === Infinity) {
      return { 
        path: [], 
        totalTime: Infinity, 
        steps: [], 
        warnings: ['No route found. Try disabling accessibility mode.'] 
      };
    }

    const path = [];
    let current = toId;
    while (current) {
      path.unshift(current);
      current = prev.get(current);
    }

    // Build step-by-step directions with warnings
    const steps = this._buildSteps(path, prevEdge, densities);
    const warnings = this._findWarnings(path, densities);

    return {
      path,
      totalTime: Math.round(dist.get(toId)),
      steps,
      warnings
    };
  }

  /**
   * Calculate weighted edge cost based on congestion.
   * 
   * Formula: baseTime × (1 + CONGESTION_FACTOR × density²)
   * 
   * Why quadratic? At low density (0.3), impact is mild (1 + 2.5×0.09 = 1.225).
   * At high density (0.8), impact is severe (1 + 2.5×0.64 = 2.6).
   * This makes the algorithm strongly prefer less congested routes.
   */
  _calculateEdgeWeight(edge, densities) {
    // Use the average density of connected zones
    const fromDensity = densities[edge.to] || 0;  // Destination zone matters more
    const density = fromDensity;
    
    // Quadratic congestion scaling
    const congestionMultiplier = 1 + this.CONGESTION_FACTOR * (density * density);
    
    // Wider corridors reduce congestion impact
    const widthFactor = 1 / Math.sqrt(edge.width || 1);
    
    return edge.baseTime * congestionMultiplier * widthFactor;
  }

  /**
   * Build step-by-step navigation instructions.
   */
  _buildSteps(path, prevEdge, densities) {
    const steps = [];
    
    for (let i = 0; i < path.length; i++) {
      const zoneId = path[i];
      const zone = this._getZone(zoneId);
      const edge = prevEdge.get(zoneId);
      const density = densities[zoneId] || 0;
      
      steps.push({
        zoneId,
        zoneName: zone?.name || zoneId,
        zoneType: zone?.type || 'unknown',
        density,
        densityLevel: this._densityLevel(density),
        travelTime: edge ? Math.round(this._calculateEdgeWeight(edge, densities)) : 0,
        hasStairs: edge?.stairs || false,
        isStart: i === 0,
        isEnd: i === path.length - 1
      });
    }
    
    return steps;
  }

  /**
   * Identify congestion warnings along the route.
   */
  _findWarnings(path, densities) {
    const warnings = [];
    
    path.forEach(zoneId => {
      const density = densities[zoneId] || 0;
      const zone = this._getZone(zoneId);
      
      if (density > 0.75) {
        warnings.push(`⚠️ ${zone?.name || zoneId} is critically congested (${Math.round(density * 100)}%)`);
      } else if (density > 0.55) {
        warnings.push(`⚡ ${zone?.name || zoneId} has heavy traffic (${Math.round(density * 100)}%)`);
      }
    });
    
    return warnings;
  }

  /**
   * Get density level string.
   */
  _densityLevel(density) {
    if (density < 0.3) return 'low';
    if (density < 0.55) return 'moderate';
    if (density < 0.75) return 'high';
    return 'critical';
  }

  /**
   * Find the nearest zone of a given type from a starting zone.
   * @param {string} fromId - Starting zone
   * @param {string} type - Target zone type (food, restroom, gate, etc.)
   * @param {Object} densities - Current densities
   * @param {Object} options - { accessible }
   * @returns {Object} { zone, route }
   */
  findNearest(fromId, type, densities = {}, options = {}) {
    const targets = zones.filter(z => z.type === type);
    let bestRoute = null;
    let bestZone = null;
    let bestTime = Infinity;

    targets.forEach(target => {
      const route = this.findRoute(fromId, target.id, densities, options);
      if (route.totalTime < bestTime) {
        bestTime = route.totalTime;
        bestRoute = route;
        bestZone = target;
      }
    });

    return { zone: bestZone, route: bestRoute };
  }

  /**
   * Find the least crowded zone of a given type.
   * @param {string} type - Zone type
   * @param {Object} densities - Current densities
   * @returns {Object} zone with lowest density
   */
  findLeastCrowded(type, densities = {}) {
    const targets = zones.filter(z => z.type === type);
    let leastCrowded = null;
    let lowestDensity = Infinity;

    targets.forEach(zone => {
      const d = densities[zone.id] || 0;
      if (d < lowestDensity) {
        lowestDensity = d;
        leastCrowded = zone;
      }
    });

    return leastCrowded;
  }
}
