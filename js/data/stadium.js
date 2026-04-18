/* ============================================
   VenueFlow — Stadium Data
   Zone graph, edges (corridors), facilities
   Defines the entire stadium topology
   ============================================ */

/**
 * Stadium layout: Oval arena with 20 zones
 * - 4 gates (N, S, E, W)
 * - 4 concourse sections
 * - 4 seating stands
 * - 2 food courts
 * - 2 restroom blocks
 * - 2 merch areas
 * - 1 VIP lounge
 * - 1 field/stage (center)
 * 
 * Coordinates are normalized to a 400x300 SVG viewBox
 */

export const ZONE_TYPES = {
  GATE: 'gate',
  CONCOURSE: 'concourse',
  STAND: 'stand',
  FOOD: 'food',
  RESTROOM: 'restroom',
  MERCH: 'merch',
  VIP: 'vip',
  FIELD: 'field'
};

export const zones = [
  // Gates (entry/exit points)
  { id: 'gate-n',   name: 'North Gate',        type: ZONE_TYPES.GATE,      capacity: 2000, x: 200, y: 20,  accessible: true,  hasStairs: false },
  { id: 'gate-s',   name: 'South Gate',        type: ZONE_TYPES.GATE,      capacity: 2000, x: 200, y: 280, accessible: true,  hasStairs: false },
  { id: 'gate-e',   name: 'East Gate',         type: ZONE_TYPES.GATE,      capacity: 1500, x: 380, y: 150, accessible: true,  hasStairs: false },
  { id: 'gate-w',   name: 'West Gate',         type: ZONE_TYPES.GATE,      capacity: 1500, x: 20,  y: 150, accessible: true,  hasStairs: false },

  // Concourses (connecting walkways)
  { id: 'conc-ne',  name: 'NE Concourse',      type: ZONE_TYPES.CONCOURSE, capacity: 3000, x: 310, y: 65,  accessible: true,  hasStairs: false },
  { id: 'conc-nw',  name: 'NW Concourse',      type: ZONE_TYPES.CONCOURSE, capacity: 3000, x: 90,  y: 65,  accessible: true,  hasStairs: false },
  { id: 'conc-se',  name: 'SE Concourse',      type: ZONE_TYPES.CONCOURSE, capacity: 3000, x: 310, y: 235, accessible: true,  hasStairs: false },
  { id: 'conc-sw',  name: 'SW Concourse',      type: ZONE_TYPES.CONCOURSE, capacity: 3000, x: 90,  y: 235, accessible: true,  hasStairs: false },

  // Seating Stands (upper level — have stairs)
  { id: 'stand-n',  name: 'North Stand',       type: ZONE_TYPES.STAND,     capacity: 5000, x: 200, y: 80,  accessible: false, hasStairs: true },
  { id: 'stand-s',  name: 'South Stand',       type: ZONE_TYPES.STAND,     capacity: 5000, x: 200, y: 220, accessible: false, hasStairs: true },
  { id: 'stand-e',  name: 'East Stand',        type: ZONE_TYPES.STAND,     capacity: 4000, x: 330, y: 150, accessible: false, hasStairs: true },
  { id: 'stand-w',  name: 'West Stand',        type: ZONE_TYPES.STAND,     capacity: 4000, x: 70,  y: 150, accessible: false, hasStairs: true },

  // Food Courts
  { id: 'food-e',   name: 'East Food Court',   type: ZONE_TYPES.FOOD,      capacity: 800,  x: 355, y: 105, accessible: true,  hasStairs: false },
  { id: 'food-w',   name: 'West Food Court',   type: ZONE_TYPES.FOOD,      capacity: 800,  x: 45,  y: 195, accessible: true,  hasStairs: false },

  // Restrooms
  { id: 'rest-ne',  name: 'NE Restrooms',      type: ZONE_TYPES.RESTROOM,  capacity: 200,  x: 340, y: 45,  accessible: true,  hasStairs: false },
  { id: 'rest-sw',  name: 'SW Restrooms',      type: ZONE_TYPES.RESTROOM,  capacity: 200,  x: 60,  y: 255, accessible: true,  hasStairs: false },

  // Merchandise
  { id: 'merch-n',  name: 'North Merch Store', type: ZONE_TYPES.MERCH,     capacity: 400,  x: 145, y: 40,  accessible: true,  hasStairs: false },
  { id: 'merch-s',  name: 'South Merch Store', type: ZONE_TYPES.MERCH,     capacity: 400,  x: 255, y: 260, accessible: true,  hasStairs: false },

  // VIP
  { id: 'vip',      name: 'VIP Lounge',        type: ZONE_TYPES.VIP,       capacity: 500,  x: 200, y: 150, accessible: true,  hasStairs: false },

  // Field / Stage (center)
  { id: 'field',    name: 'Field / Stage',      type: ZONE_TYPES.FIELD,     capacity: 0,    x: 200, y: 150, accessible: false, hasStairs: false }
];

/**
 * Edges represent corridors between zones.
 * baseTime = time in seconds to traverse under zero congestion.
 * width = relative corridor width (affects congestion scaling).
 */
export const edges = [
  // North Gate connections
  { from: 'gate-n',  to: 'conc-ne',  baseTime: 45,  width: 2, stairs: false, accessible: true },
  { from: 'gate-n',  to: 'conc-nw',  baseTime: 45,  width: 2, stairs: false, accessible: true },
  { from: 'gate-n',  to: 'merch-n',  baseTime: 30,  width: 1, stairs: false, accessible: true },

  // South Gate connections
  { from: 'gate-s',  to: 'conc-se',  baseTime: 45,  width: 2, stairs: false, accessible: true },
  { from: 'gate-s',  to: 'conc-sw',  baseTime: 45,  width: 2, stairs: false, accessible: true },
  { from: 'gate-s',  to: 'merch-s',  baseTime: 30,  width: 1, stairs: false, accessible: true },

  // East Gate connections
  { from: 'gate-e',  to: 'conc-ne',  baseTime: 50,  width: 2, stairs: false, accessible: true },
  { from: 'gate-e',  to: 'conc-se',  baseTime: 50,  width: 2, stairs: false, accessible: true },
  { from: 'gate-e',  to: 'food-e',   baseTime: 25,  width: 1, stairs: false, accessible: true },

  // West Gate connections
  { from: 'gate-w',  to: 'conc-nw',  baseTime: 50,  width: 2, stairs: false, accessible: true },
  { from: 'gate-w',  to: 'conc-sw',  baseTime: 50,  width: 2, stairs: false, accessible: true },
  { from: 'gate-w',  to: 'food-w',   baseTime: 25,  width: 1, stairs: false, accessible: true },

  // Concourse interconnections (the ring)
  { from: 'conc-ne', to: 'conc-nw',  baseTime: 60,  width: 3, stairs: false, accessible: true },
  { from: 'conc-ne', to: 'conc-se',  baseTime: 60,  width: 3, stairs: false, accessible: true },
  { from: 'conc-se', to: 'conc-sw',  baseTime: 60,  width: 3, stairs: false, accessible: true },
  { from: 'conc-sw', to: 'conc-nw',  baseTime: 60,  width: 3, stairs: false, accessible: true },

  // Concourse → Stands (stairs required)
  { from: 'conc-ne', to: 'stand-n',  baseTime: 40,  width: 1, stairs: true,  accessible: false },
  { from: 'conc-ne', to: 'stand-e',  baseTime: 40,  width: 1, stairs: true,  accessible: false },
  { from: 'conc-nw', to: 'stand-n',  baseTime: 40,  width: 1, stairs: true,  accessible: false },
  { from: 'conc-nw', to: 'stand-w',  baseTime: 40,  width: 1, stairs: true,  accessible: false },
  { from: 'conc-se', to: 'stand-s',  baseTime: 40,  width: 1, stairs: true,  accessible: false },
  { from: 'conc-se', to: 'stand-e',  baseTime: 40,  width: 1, stairs: true,  accessible: false },
  { from: 'conc-sw', to: 'stand-s',  baseTime: 40,  width: 1, stairs: true,  accessible: false },
  { from: 'conc-sw', to: 'stand-w',  baseTime: 40,  width: 1, stairs: true,  accessible: false },

  // Concourse → Facilities
  { from: 'conc-ne', to: 'food-e',   baseTime: 20,  width: 1, stairs: false, accessible: true },
  { from: 'conc-ne', to: 'rest-ne',  baseTime: 15,  width: 1, stairs: false, accessible: true },
  { from: 'conc-sw', to: 'food-w',   baseTime: 20,  width: 1, stairs: false, accessible: true },
  { from: 'conc-sw', to: 'rest-sw',  baseTime: 15,  width: 1, stairs: false, accessible: true },
  { from: 'conc-nw', to: 'merch-n',  baseTime: 20,  width: 1, stairs: false, accessible: true },
  { from: 'conc-se', to: 'merch-s',  baseTime: 20,  width: 1, stairs: false, accessible: true },

  // VIP access (from concourses, no stairs — elevator)
  { from: 'conc-ne', to: 'vip',      baseTime: 35,  width: 1, stairs: false, accessible: true },
  { from: 'conc-nw', to: 'vip',      baseTime: 35,  width: 1, stairs: false, accessible: true },

  // Cross-connections for more routing options
  { from: 'food-e',  to: 'rest-ne',  baseTime: 30,  width: 1, stairs: false, accessible: true },
  { from: 'food-w',  to: 'rest-sw',  baseTime: 30,  width: 1, stairs: false, accessible: true },
  { from: 'merch-n', to: 'conc-ne',  baseTime: 25,  width: 1, stairs: false, accessible: true },
  { from: 'merch-s', to: 'conc-sw',  baseTime: 25,  width: 1, stairs: false, accessible: true }
];

/**
 * Facilities with queue/service properties.
 * servers = number of parallel service points.
 * avgServiceTime = seconds per person served.
 */
export const facilities = [
  // Food courts
  { id: 'food-counter-e1', zone: 'food-e',  type: 'food', name: 'Burger Joint',      servers: 3, avgServiceTime: 90  },
  { id: 'food-counter-e2', zone: 'food-e',  type: 'food', name: 'Pizza Stand',        servers: 2, avgServiceTime: 75  },
  { id: 'food-counter-w1', zone: 'food-w',  type: 'food', name: 'Taco Bar',           servers: 3, avgServiceTime: 80  },
  { id: 'food-counter-w2', zone: 'food-w',  type: 'food', name: 'Drinks & Snacks',    servers: 4, avgServiceTime: 45  },

  // Restrooms
  { id: 'restroom-ne',     zone: 'rest-ne', type: 'restroom', name: 'NE Restrooms',   servers: 8, avgServiceTime: 120 },
  { id: 'restroom-sw',     zone: 'rest-sw', type: 'restroom', name: 'SW Restrooms',   servers: 8, avgServiceTime: 120 },

  // Gates (entry scanning)
  { id: 'gate-scan-n',     zone: 'gate-n',  type: 'gate', name: 'North Entry Scan',   servers: 6, avgServiceTime: 15  },
  { id: 'gate-scan-s',     zone: 'gate-s',  type: 'gate', name: 'South Entry Scan',   servers: 6, avgServiceTime: 15  },
  { id: 'gate-scan-e',     zone: 'gate-e',  type: 'gate', name: 'East Entry Scan',    servers: 4, avgServiceTime: 15  },
  { id: 'gate-scan-w',     zone: 'gate-w',  type: 'gate', name: 'West Entry Scan',    servers: 4, avgServiceTime: 15  },

  // Merchandise
  { id: 'merch-counter-n', zone: 'merch-n', type: 'merch', name: 'North Merch',       servers: 2, avgServiceTime: 180 },
  { id: 'merch-counter-s', zone: 'merch-s', type: 'merch', name: 'South Merch',       servers: 2, avgServiceTime: 180 }
];

/**
 * SVG path data for each zone polygon.
 * These define the visual shape of each zone on the stadium map.
 */
export const zoneShapes = {
  'gate-n':   { path: 'M 170,5 L 230,5 L 235,30 L 165,30 Z' },
  'gate-s':   { path: 'M 170,295 L 230,295 L 235,270 L 165,270 Z' },
  'gate-e':   { path: 'M 395,125 L 395,175 L 370,180 L 370,120 Z' },
  'gate-w':   { path: 'M 5,125 L 5,175 L 30,180 L 30,120 Z' },

  'conc-ne':  { path: 'M 240,30 L 370,60 L 370,115 L 320,100 L 260,55 Z' },
  'conc-nw':  { path: 'M 160,30 L 30,60 L 30,115 L 80,100 L 140,55 Z' },
  'conc-se':  { path: 'M 240,270 L 370,240 L 370,185 L 320,200 L 260,245 Z' },
  'conc-sw':  { path: 'M 160,270 L 30,240 L 30,185 L 80,200 L 140,245 Z' },

  'stand-n':  { path: 'M 140,60 L 260,60 L 280,100 L 120,100 Z' },
  'stand-s':  { path: 'M 140,240 L 260,240 L 280,200 L 120,200 Z' },
  'stand-e':  { path: 'M 315,105 L 365,120 L 365,180 L 315,195 Z' },
  'stand-w':  { path: 'M 85,105 L 35,120 L 35,180 L 85,195 Z' },

  'food-e':   { path: 'M 345,85 L 385,95 L 385,120 L 345,110 Z' },
  'food-w':   { path: 'M 55,190 L 15,180 L 15,205 L 55,215 Z' },

  'rest-ne':  { path: 'M 330,35 L 385,50 L 385,75 L 330,60 Z' },
  'rest-sw':  { path: 'M 70,240 L 15,225 L 15,250 L 70,265 Z' },

  'merch-n':  { path: 'M 120,25 L 160,25 L 160,50 L 120,50 Z' },
  'merch-s':  { path: 'M 240,250 L 280,250 L 280,275 L 240,275 Z' },

  'vip':      { path: 'M 170,130 L 230,130 L 230,170 L 170,170 Z' },
  'field':    { path: 'M 125,105 L 275,105 L 310,150 L 275,195 L 125,195 L 90,150 Z' }
};

/**
 * Get a zone by ID.
 */
export function getZone(id) {
  return zones.find(z => z.id === id);
}

/**
 * Get all edges connected to a zone (bidirectional).
 */
export function getEdgesForZone(zoneId) {
  return edges.filter(e => e.from === zoneId || e.to === zoneId);
}

/**
 * Get all facilities in a zone.
 */
export function getFacilitiesInZone(zoneId) {
  return facilities.filter(f => f.zone === zoneId);
}

/**
 * Get zones by type.
 */
export function getZonesByType(type) {
  return zones.filter(z => z.type === type);
}

/**
 * Build adjacency list for routing.
 * Returns Map<zoneId, Array<{to, baseTime, width, stairs, accessible}>>
 */
export function buildAdjacencyList() {
  const adj = new Map();
  
  // Initialize all zones
  zones.forEach(z => adj.set(z.id, []));
  
  // Add edges (bidirectional)
  edges.forEach(e => {
    adj.get(e.from).push({
      to: e.to,
      baseTime: e.baseTime,
      width: e.width,
      stairs: e.stairs,
      accessible: e.accessible
    });
    adj.get(e.to).push({
      to: e.from,
      baseTime: e.baseTime,
      width: e.width,
      stairs: e.stairs,
      accessible: e.accessible
    });
  });
  
  return adj;
}
