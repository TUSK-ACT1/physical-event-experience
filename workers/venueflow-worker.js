/* ============================================
   VenueFlow — Cloudflare Worker
   Lightweight API for decision-making logic
   
   This file demonstrates how VenueFlow's engine
   would run server-side on Cloudflare Workers.
   In the demo, all logic runs client-side; this
   worker shows the production API structure.
   ============================================ */

/**
 * CORS headers for cross-origin requests.
 */
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json'
};

/**
 * Simulated in-memory state (in production, this
 * would come from Durable Objects or KV storage).
 */
let currentDensities = {};
let currentQueues = {};
let currentPhase = 'event-start';

/**
 * Main fetch handler for the Cloudflare Worker.
 */
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    try {
      // ── API Routes ──
      switch (true) {
        case path === '/api/density':
          return handleDensity(url);

        case path === '/api/route':
          return handleRoute(url);

        case path === '/api/waittimes':
          return handleWaitTimes(url);

        case path === '/api/alerts':
          return handleAlerts(url);

        case path === '/api/chat' && request.method === 'POST':
          return handleChat(request);

        case path === '/api/health':
          return jsonResponse({ status: 'ok', timestamp: Date.now() });

        default:
          return jsonResponse({ error: 'Not found' }, 404);
      }
    } catch (err) {
      return jsonResponse({ error: err.message }, 500);
    }
  }
};

// ── Route Handlers ─────────────────────

/**
 * GET /api/density
 * Returns current zone density data.
 * Query params: ?zone=gate-n (optional, filter by zone)
 */
function handleDensity(url) {
  const zoneFilter = url.searchParams.get('zone');

  // Generate mock densities (in production, read from KV/DO)
  const densities = generateMockDensities();

  if (zoneFilter) {
    const density = densities[zoneFilter];
    if (density === undefined) {
      return jsonResponse({ error: `Zone '${zoneFilter}' not found` }, 404);
    }
    return jsonResponse({
      zone: zoneFilter,
      density,
      level: classifyDensity(density),
      timestamp: Date.now()
    });
  }

  return jsonResponse({
    densities,
    timestamp: Date.now(),
    phase: currentPhase
  });
}

/**
 * GET /api/route?from=X&to=Y&accessible=false
 * Returns optimal congestion-weighted route.
 */
function handleRoute(url) {
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  const accessible = url.searchParams.get('accessible') === 'true';

  if (!from || !to) {
    return jsonResponse({ error: 'Missing required params: from, to' }, 400);
  }

  // Simplified Dijkstra (same logic as client-side engine)
  // In production, this would use the full RoutingEngine
  const densities = generateMockDensities();
  const route = simplifiedRoute(from, to, densities, accessible);

  return jsonResponse({
    from,
    to,
    accessible,
    ...route,
    timestamp: Date.now()
  });
}

/**
 * GET /api/waittimes
 * Returns predicted wait times for all facilities.
 * Query params: ?type=food (optional filter)
 */
function handleWaitTimes(url) {
  const typeFilter = url.searchParams.get('type');

  const waitTimes = generateMockWaitTimes();
  const filtered = typeFilter
    ? waitTimes.filter(w => w.type === typeFilter)
    : waitTimes;

  return jsonResponse({
    waitTimes: filtered,
    phase: currentPhase,
    timestamp: Date.now()
  });
}

/**
 * GET /api/alerts
 * Returns active predictive alerts.
 */
function handleAlerts() {
  const alerts = generateMockAlerts();

  return jsonResponse({
    alerts,
    count: alerts.length,
    timestamp: Date.now()
  });
}

/**
 * POST /api/chat
 * Processes a chat query and returns AI response.
 * Body: { query: "string", userLocation: "zone-id" }
 */
async function handleChat(request) {
  const body = await request.json();
  const { query, userLocation = 'gate-n' } = body;

  if (!query) {
    return jsonResponse({ error: 'Missing query in request body' }, 400);
  }

  const response = processQuery(query.toLowerCase(), userLocation);

  return jsonResponse({
    query,
    response,
    timestamp: Date.now()
  });
}

// ── Decision Logic ─────────────────────

/**
 * Simple chat query processor (mirrors client-side ChatAssistant).
 */
function processQuery(q, userLocation) {
  if (q.includes('help') || q === 'hi') {
    return {
      text: 'I can help with: crowd levels, wait times, routes, exits, food courts, and restrooms. Just ask!',
      type: 'help'
    };
  }

  if (q.includes('crowd') || q.includes('busy')) {
    const densities = generateMockDensities();
    const sorted = Object.entries(densities).sort((a, b) => b[1] - a[1]);
    return {
      text: `Most crowded: ${sorted[0][0]} (${Math.round(sorted[0][1] * 100)}%). Least crowded: ${sorted[sorted.length - 1][0]} (${Math.round(sorted[sorted.length - 1][1] * 100)}%).`,
      type: 'crowd',
      data: densities
    };
  }

  if (q.includes('wait') || q.includes('queue')) {
    const waitTimes = generateMockWaitTimes();
    const best = waitTimes.sort((a, b) => a.waitMinutes - b.waitMinutes)[0];
    return {
      text: `Shortest wait: ${best.name} (${best.waitMinutes} min). ${best.queueLength} people in line.`,
      type: 'wait',
      data: waitTimes
    };
  }

  if (q.includes('exit') || q.includes('leave')) {
    return {
      text: `Based on current congestion, the fastest exit from ${userLocation} is the West Gate (~2 min walk).`,
      type: 'route'
    };
  }

  return {
    text: 'I didn\'t quite understand that. Try asking about crowds, wait times, routes, or exits.',
    type: 'default'
  };
}

// ── Mock Data Generators ─────────────────────

function generateMockDensities() {
  const zoneIds = [
    'gate-n', 'gate-s', 'gate-e', 'gate-w',
    'conc-ne', 'conc-nw', 'conc-se', 'conc-sw',
    'stand-n', 'stand-s', 'stand-e', 'stand-w',
    'food-e', 'food-w', 'rest-ne', 'rest-sw',
    'merch-n', 'merch-s', 'vip'
  ];

  const densities = {};
  zoneIds.forEach(id => {
    densities[id] = Math.round((0.2 + Math.random() * 0.6) * 100) / 100;
  });
  return densities;
}

function generateMockWaitTimes() {
  return [
    { id: 'food-counter-e1', name: 'Burger Joint', type: 'food', zone: 'food-e', waitMinutes: Math.round(3 + Math.random() * 15), queueLength: Math.floor(5 + Math.random() * 25) },
    { id: 'food-counter-e2', name: 'Pizza Stand', type: 'food', zone: 'food-e', waitMinutes: Math.round(2 + Math.random() * 12), queueLength: Math.floor(3 + Math.random() * 20) },
    { id: 'food-counter-w1', name: 'Taco Bar', type: 'food', zone: 'food-w', waitMinutes: Math.round(3 + Math.random() * 10), queueLength: Math.floor(4 + Math.random() * 18) },
    { id: 'food-counter-w2', name: 'Drinks & Snacks', type: 'food', zone: 'food-w', waitMinutes: Math.round(1 + Math.random() * 8), queueLength: Math.floor(2 + Math.random() * 15) },
    { id: 'restroom-ne', name: 'NE Restrooms', type: 'restroom', zone: 'rest-ne', waitMinutes: Math.round(2 + Math.random() * 10), queueLength: Math.floor(5 + Math.random() * 15) },
    { id: 'restroom-sw', name: 'SW Restrooms', type: 'restroom', zone: 'rest-sw', waitMinutes: Math.round(2 + Math.random() * 10), queueLength: Math.floor(5 + Math.random() * 15) },
    { id: 'gate-scan-n', name: 'North Entry', type: 'gate', zone: 'gate-n', waitMinutes: Math.round(1 + Math.random() * 5), queueLength: Math.floor(10 + Math.random() * 30) },
    { id: 'gate-scan-s', name: 'South Entry', type: 'gate', zone: 'gate-s', waitMinutes: Math.round(1 + Math.random() * 5), queueLength: Math.floor(10 + Math.random() * 30) }
  ];
}

function generateMockAlerts() {
  const alerts = [];
  const densities = generateMockDensities();

  Object.entries(densities).forEach(([zoneId, density]) => {
    if (density > 0.7) {
      alerts.push({
        id: `alert-${zoneId}`,
        zone: zoneId,
        level: density > 0.85 ? 'critical' : 'warning',
        title: `${zoneId} congestion ${density > 0.85 ? 'critical' : 'building'}`,
        message: `Density at ${Math.round(density * 100)}%. Consider alternate routes.`,
        timestamp: Date.now()
      });
    }
  });

  return alerts;
}

function classifyDensity(d) {
  if (d < 0.3) return 'low';
  if (d < 0.55) return 'moderate';
  if (d < 0.75) return 'high';
  return 'critical';
}

/**
 * Simplified route (placeholder for full Dijkstra).
 * In production, this would use the same RoutingEngine as the client.
 */
function simplifiedRoute(from, to, densities, accessible) {
  return {
    path: [from, to],
    totalTime: Math.round(30 + Math.random() * 120),
    steps: [
      { zone: from, name: from, type: 'start' },
      { zone: to, name: to, type: 'end' }
    ],
    warnings: densities[to] > 0.7 ? [`Destination ${to} has high congestion`] : []
  };
}

// ── Utility ─────────────────────

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: CORS_HEADERS
  });
}
