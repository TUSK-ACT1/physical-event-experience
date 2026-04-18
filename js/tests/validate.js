/* ============================================
   VenueFlow — Validation Suite v2
   Lightweight functional tests that run in the
   browser console to verify core logic paths.
   
   Usage: import and call from browser console:
     import('./js/tests/validate.js').then(m => m.runAll())
   
   Or via the debug API:
     window.__venueflow_validate()
   ============================================ */

import { formatTime, formatDensity, clamp, sanitizeHtml, timeAgo } from '../utils/helpers.js';
import { RoutingEngine } from '../engine/routing.js';
import { WaitTimeEngine } from '../engine/waittime.js';
import { Simulator } from '../data/simulator.js';
import { zones } from '../data/stadium.js';

/** Simple assertion helper */
function assert(condition, testName) {
  if (condition) {
    console.log(`  ✅ ${testName}`);
    return true;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    return false;
  }
}

let passed = 0;
let failed = 0;

function check(condition, name) {
  if (assert(condition, name)) passed++;
  else failed++;
}

// ── Test Groups ─────────────────────

function testHelpers() {
  console.group('🔧 Helpers');

  check(formatTime(-5) === '-- min', 'formatTime(-5) returns fallback');
  check(formatTime(NaN) === '-- min', 'formatTime(NaN) returns fallback');
  check(formatTime(Infinity) === '-- min', 'formatTime(Infinity) returns fallback');
  check(formatTime(30) === '< 1 min', 'formatTime(30) returns < 1 min');
  check(formatTime(120) === '2 min', 'formatTime(120) returns 2 min');
  check(formatTime(3660).includes('1h'), 'formatTime(3660) includes hours');

  check(formatDensity(0.5) === '50%', 'formatDensity(0.5) = 50%');
  check(formatDensity(1.5) === '100%', 'formatDensity(1.5) clamps to 100%');
  check(formatDensity(-0.3) === '0%', 'formatDensity(-0.3) clamps to 0%');
  check(formatDensity(NaN) === '--%', 'formatDensity(NaN) returns fallback');
  check(formatDensity('hello') === '--%', 'formatDensity(string) returns fallback');

  check(clamp(5, 0, 10) === 5, 'clamp(5, 0, 10) = 5');
  check(clamp(-5, 0, 10) === 0, 'clamp(-5, 0, 10) = 0');
  check(clamp(15, 0, 10) === 10, 'clamp(15, 0, 10) = 10');

  check(sanitizeHtml('<script>alert(1)</script>') === '&lt;script&gt;alert(1)&lt;/script&gt;', 'sanitizeHtml escapes script tags');
  check(sanitizeHtml('Hello & welcome') === 'Hello &amp; welcome', 'sanitizeHtml escapes &');
  check(sanitizeHtml(null) === '', 'sanitizeHtml(null) returns empty');
  check(sanitizeHtml(123) === '', 'sanitizeHtml(number) returns empty');

  check(timeAgo(Date.now()) === 'just now', 'timeAgo(now) = just now');
  check(timeAgo(Date.now() + 60000) === 'just now', 'timeAgo(future) = just now');
  check(timeAgo('not-a-number') === '', 'timeAgo(invalid) returns empty');

  console.groupEnd();
}

function testRouting() {
  console.group('🧭 Routing Engine');

  const router = new RoutingEngine();
  const fakeDensities = {};
  zones.forEach(z => { fakeDensities[z.id] = 0.3; });

  const same = router.findRoute('gate-n', 'gate-n', fakeDensities);
  check(same.path.length === 1, 'Same origin/destination returns single node');
  check(same.totalTime === 0, 'Same origin/destination returns 0 time');

  const invalid = router.findRoute('nonexistent', 'gate-n', fakeDensities);
  check(invalid.path.length === 0, 'Invalid zone returns empty path');
  check(invalid.warnings.length > 0, 'Invalid zone returns warning');

  const route = router.findRoute('gate-n', 'gate-s', fakeDensities);
  check(route.path.length >= 2, 'Valid route has at least 2 nodes');
  check(route.totalTime > 0 && route.totalTime < Infinity, 'Valid route has finite time');
  check(route.steps.length === route.path.length, 'Steps match path length');

  const accessRoute = router.findRoute('gate-n', 'gate-s', fakeDensities, { accessible: true });
  check(accessRoute.path.length >= 2 || accessRoute.warnings.length > 0, 'Accessible route returns result or warning');

  const nearest = router.findNearest('gate-n', 'food', fakeDensities);
  check(nearest.zone !== null, 'findNearest returns a zone');
  check(nearest.route !== null, 'findNearest returns a route');
  check(nearest.zone.type === 'food', 'findNearest returns correct type');

  fakeDensities['food-e'] = 0.1;
  fakeDensities['food-w'] = 0.9;
  const least = router.findLeastCrowded('food', fakeDensities);
  check(least !== null, 'findLeastCrowded returns a zone');
  check(least.id === 'food-e', 'findLeastCrowded returns the least dense');

  console.groupEnd();
}

function testSimulator() {
  console.group('📊 Simulator');

  const sim = new Simulator();

  check(sim.densities.size > 0, 'Simulator initializes with densities');
  check(sim.queueLengths.size > 0, 'Simulator initializes with queue lengths');
  check(sim.tickCount === 0, 'Simulator starts at tick 0');

  let allInRange = true;
  sim.densities.forEach(d => {
    if (d < 0 || d > 1) allInRange = false;
  });
  check(allInRange, 'All initial densities in [0, 1]');

  sim.start(1000);
  check(sim.tickCount >= 1, 'First tick fires immediately');
  sim.stop();

  const wasPeak = sim.peakMode;
  const result = sim.togglePeakMode();
  check(result !== wasPeak, 'togglePeakMode flips state');

  sim.reset();
  check(sim.tickCount === 0, 'reset() resets tick counter');
  check(sim.peakMode === false, 'reset() clears peak mode');

  sim.destroy();
  check(sim.densities.size === 0, 'destroy() clears densities');

  console.groupEnd();
}

function testWaitTime() {
  console.group('⏱️ Wait Time Engine');

  const engine = new WaitTimeEngine();
  const sim = new Simulator();
  const queues = sim.getAllQueueLengths();
  const phase = sim.getCurrentPhase();

  const predictions = engine.predictAll(queues, phase);
  check(predictions.length > 0, 'predictAll returns predictions');
  check(predictions.every(p => p.waitMinutes >= 0), 'All wait times are non-negative');
  check(predictions.every(p => p.confidence >= 0 && p.confidence <= 100), 'All confidence values in [0, 100]');
  check(predictions.every(p => ['up', 'down', 'stable'].includes(p.trend)), 'All trends are valid');

  const best = engine.getBest('food', queues, phase);
  check(best !== null, 'getBest returns a result');
  check(best.facilityType === 'food', 'getBest returns correct type');

  const zeroPredict = engine.predict('food-counter-e1', 0, phase);
  check(zeroPredict.waitMinutes === 0, 'Zero queue = zero wait');
  check(zeroPredict.confidence === 95, 'Zero queue has 95% confidence (fast path)');
  check(zeroPredict.facilityName === 'Burger Joint', 'Zero queue returns correct facility name');

  const unknown = engine.predict('nonexistent', 5, phase);
  check(unknown.waitMinutes === 0, 'Unknown facility returns 0 wait');
  check(unknown.facilityName === 'Unknown', 'Unknown facility has Unknown name');

  sim.destroy();
  console.groupEnd();
}

function testPlanner() {
  console.group('🗂️ Planner / Congestion');

  const router = new RoutingEngine();
  const fakeDensities = {};
  zones.forEach(z => { fakeDensities[z.id] = 0.3; });

  // Test routing foundations for planner
  const routeAB = router.findRoute('gate-n', 'food-e', fakeDensities);
  const routeBC = router.findRoute('food-e', 'rest-ne', fakeDensities);
  check(routeAB.totalTime > 0, 'Planner sub-route A→B has positive time');
  check(routeBC.totalTime > 0, 'Planner sub-route B→C has positive time');

  // Route concatenation
  const combined = routeAB.path.length + routeBC.path.length - 1;
  check(combined >= 3, 'Combined multi-stop path has >= 3 nodes');

  // Congestion factor verification
  const highDensities = {};
  zones.forEach(z => { highDensities[z.id] = 0.9; });
  const congestedRoute = router.findRoute('gate-n', 'food-e', highDensities);
  check(congestedRoute.totalTime > routeAB.totalTime, 'High congestion increases travel time');

  const ratio = congestedRoute.totalTime / routeAB.totalTime;
  check(ratio > 1.5, 'Congestion ratio > 1.5x at density 0.9 vs 0.3');

  console.groupEnd();
}

function testAccessibility() {
  console.group('♿ Accessibility (DOM)');

  const skipLink = document.querySelector('.skip-link');
  check(skipLink !== null, 'Skip-to-content link exists');
  check(skipLink?.getAttribute('href') === '#app-content', 'Skip link targets #app-content');

  const main = document.getElementById('app-content');
  check(main !== null, 'Main content has id="app-content"');

  const nav = document.querySelector('.bottom-nav');
  check(nav?.getAttribute('role') === 'tablist', 'Bottom nav has role="tablist"');

  const tabs = document.querySelectorAll('.bottom-nav .nav-item');
  check(tabs.length === 5, 'Bottom nav has 5 tab buttons');
  const allHaveRole = Array.from(tabs).every(t => t.getAttribute('role') === 'tab');
  check(allHaveRole, 'All nav buttons have role="tab"');

  const activeTab = document.querySelector('.nav-item.active');
  check(activeTab?.getAttribute('aria-selected') === 'true', 'Active tab has aria-selected="true"');

  const svg = document.getElementById('stadium-map');
  check(svg?.getAttribute('role') === 'img', 'Stadium SVG has role="img"');
  check(svg?.getAttribute('aria-label')?.includes('heatmap'), 'Stadium SVG has descriptive aria-label');

  const chatInput = document.getElementById('chat-input');
  check(chatInput?.getAttribute('maxlength') === '300', 'Chat input has maxlength="300"');
  check(chatInput?.getAttribute('aria-label') !== null, 'Chat input has aria-label');

  const alertsDiv = document.getElementById('alerts-content');
  check(alertsDiv?.getAttribute('aria-live') === 'polite', 'Alerts container has aria-live="polite"');

  const fromLabel = document.querySelector('label[for="route-from"]');
  const toLabel = document.querySelector('label[for="route-to"]');
  check(fromLabel !== null, 'FROM label has for="route-from"');
  check(toLabel !== null, 'TO label has for="route-to"');

  let hasReducedMotion = false;
  try {
    Array.from(document.styleSheets).forEach(sheet => {
      try {
        Array.from(sheet.cssRules || []).forEach(rule => {
          if (rule.conditionText && rule.conditionText.includes('prefers-reduced-motion')) {
            hasReducedMotion = true;
          }
        });
      } catch (e) { /* cross-origin */ }
    });
  } catch (e) { /* ignore */ }
  check(hasReducedMotion, 'CSS includes prefers-reduced-motion media query');

  const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
  check(csp !== null, 'Content-Security-Policy meta tag present');

  console.groupEnd();
}

// ── Run All ─────────────────────

export function runAll() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🏟️ VenueFlow Validation Suite v2');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  passed = 0;
  failed = 0;

  testHelpers();
  testRouting();
  testSimulator();
  testWaitTime();
  testPlanner();
  testAccessibility();

  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📋 Results: ${passed} passed, ${failed} failed`);
  if (failed === 0) {
    console.log('🎉 All tests passed!');
  } else {
    console.warn(`⚠️ ${failed} test(s) failed.`);
  }
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  return { passed, failed, total: passed + failed };
}

// Auto-expose for easy console access
if (typeof window !== 'undefined') {
  window.__venueflow_validate = runAll;
}
