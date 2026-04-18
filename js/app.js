/* ============================================
   VenueFlow — Application Entry Point
   Initializes all systems, wires up events,
   and starts the simulation loop
   ============================================ */

import { zones } from './data/stadium.js';
import { Simulator } from './data/simulator.js';
import { HeatmapEngine } from './engine/heatmap.js';
import { RoutingEngine } from './engine/routing.js';
import { WaitTimeEngine } from './engine/waittime.js';
import { AlertEngine } from './engine/alerts.js';
import { PlannerEngine } from './engine/planner.js';
import { NavigationController } from './ui/navigation.js';
import { ChatAssistant } from './ui/chat.js';
import { ControlsManager } from './ui/controls.js';
import { renderQueuePanel, renderAlertsPanel, renderRouteResult, renderPlannerResult, populateZoneSelect } from './ui/renderer.js';
import { $, formatTime } from './utils/helpers.js';

/**
 * VenueFlowApp — main application controller.
 * Orchestrates all engines and UI components.
 */
class VenueFlowApp {
  constructor() {
    // Core systems
    this.simulator = new Simulator();
    this.heatmap = null;
    this.router = new RoutingEngine();
    this.waitEngine = new WaitTimeEngine();
    this.alertEngine = new AlertEngine();
    this.planner = new PlannerEngine();
    
    // UI controllers
    this.nav = new NavigationController();
    this.chat = null;
    this.controls = new ControlsManager();
    
    // State
    this.userLocation = 'gate-n';   // Default starting position
    this.plannerDestinations = [];  // Multi-destination planner list
  }

  /**
   * Initialize the entire application.
   */
  init() {
    try {
      console.log('🏟️ VenueFlow initializing...');

      // Initialize heatmap (needs DOM elements)
      this.heatmap = new HeatmapEngine(
        $('heatmap-container'),
        $('zone-popup')
      );

      // Initialize chat
      this.chat = new ChatAssistant(
        $('chat-messages'),
        $('chat-input'),
        $('chat-send-btn')
      );

      // Wire up chat data providers
      this.chat.getSimulator = () => this.simulator;
      this.chat.getRouter = () => this.router;
      this.chat.getWaitEngine = () => this.waitEngine;
      this.chat.getAlertEngine = () => this.alertEngine;
      this.chat.getPlannerEngine = () => this.planner;
      this.chat.userLocation = this.userLocation;

      // Initialize navigation
      this.nav.init();
      this.nav.onTabChange = (tab) => this._onTabChange(tab);

      // Initialize controls
      this.controls.init();
      this.controls.onPeakModeChange = (enabled) => this._onPeakModeToggle(enabled);
      this.controls.onAccessibilityChange = (enabled) => this._onAccessibilityToggle(enabled);
      this.controls.onQuickAction = (action) => this._onQuickAction(action);

      // Heatmap zone click
      this.heatmap.onZoneClick = (zone) => this._onZoneClick(zone);

      // Populate route selectors
      this._populateSelects();

      // Set up simulator callbacks
      this.simulator.onUpdate = (data) => this._onSimulatorUpdate(data);
      this.simulator.onPhaseChange = (phase) => this._onPhaseChange(phase);

      // Alert engine callbacks
      this.alertEngine.onNewAlert = (alert) => this._onNewAlert(alert);

      // Start simulation
      this.simulator.start(3000);  // Update every 3 seconds

      // Set initial phase display
      this._onPhaseChange(this.simulator.getCurrentPhase());

      console.log('✅ VenueFlow ready!');
    } catch (err) {
      console.error('❌ VenueFlow initialization failed:', err);
    }
  }

  // ── Event Handlers ─────────────────────

  /**
   * Called on every simulation tick (every 3s).
   * This is the main update loop for all UI components.
   */
  _onSimulatorUpdate(data) {
    // 1. Update heatmap colors
    this.heatmap.update(data.densities);

    // 2. Run alert analysis
    const alerts = this.alertEngine.analyze(data.densities, this.simulator, data.phase);
    
    // 3. Update alert badge count
    const alertCounts = this.alertEngine.getAlertCounts();
    this.nav.updateAlertBadge(alertCounts.critical + alertCounts.warning);

    // 4. Update active panel content
    const currentTab = this.nav.getCurrentTab();
    
    if (currentTab === 'queues') {
      this._updateQueuesPanel(data);
    }
    
    if (currentTab === 'alerts') {
      this._updateAlertsPanel();
    }

    // 5. Update header stats
    this._updateHeaderStats(data);
  }

  /**
   * Event phase changed.
   */
  _onPhaseChange(phase) {
    const phaseEl = $('event-phase-text');
    if (phaseEl) {
      phaseEl.textContent = phase.name;
    }
  }

  /**
   * New alert triggered.
   */
  _onNewAlert(alert) {
    // If user is not on alerts tab, the badge will draw attention
    console.log(`🚨 Alert: ${alert.title}`);
  }

  /**
   * Tab changed.
   */
  _onTabChange(tab) {
    if (tab === 'queues') {
      this._updateQueuesPanel({
        queues: this.simulator.getAllQueueLengths()
      });
    }
    if (tab === 'alerts') {
      this._updateAlertsPanel();
    }
  }

  /**
   * Peak mode toggled.
   */
  _onPeakModeToggle(enabled) {
    this.simulator.togglePeakMode();
    console.log(`🔥 Peak mode: ${enabled ? 'ON' : 'OFF'}`);
  }

  /**
   * Accessibility mode toggled.
   */
  _onAccessibilityToggle(enabled) {
    console.log(`♿ Accessibility mode: ${enabled ? 'ON' : 'OFF'}`);
  }

  /**
   * Zone clicked on heatmap.
   */
  _onZoneClick(zone) {
    // Switch to route tab with this zone as destination
    const destSelect = $('route-to');
    if (destSelect) {
      destSelect.value = zone.id;
    }
  }

  /**
   * Quick action button pressed.
   */
  _onQuickAction(action) {
    const densities = this.simulator.getAllDensities();
    const options = { accessible: this.controls.accessibilityMode };

    switch (action) {
      case 'nearest-restroom': {
        const result = this.router.findNearest(this.userLocation, 'restroom', densities, options);
        if (result.zone && result.route) {
          this.nav.switchTo('route');
          renderRouteResult($('route-result-container'), result.route);
          this.heatmap.drawRoute(result.route.path, options.accessible);
          const destSelect = $('route-to');
          if (destSelect) destSelect.value = result.zone.id;
        }
        break;
      }
      case 'best-food': {
        const result = this.router.findNearest(this.userLocation, 'food', densities, options);
        if (result.zone && result.route) {
          this.nav.switchTo('route');
          renderRouteResult($('route-result-container'), result.route);
          this.heatmap.drawRoute(result.route.path, options.accessible);
          const destSelect = $('route-to');
          if (destSelect) destSelect.value = result.zone.id;
        }
        break;
      }
      case 'fastest-exit': {
        let bestGate = null;
        let bestRoute = null;
        let bestTime = Infinity;
        zones.filter(z => z.type === 'gate').forEach(gate => {
          const route = this.router.findRoute(this.userLocation, gate.id, densities, options);
          if (route.totalTime < bestTime) {
            bestTime = route.totalTime;
            bestRoute = route;
            bestGate = gate;
          }
        });
        if (bestRoute) {
          this.nav.switchTo('route');
          renderRouteResult($('route-result-container'), bestRoute);
          this.heatmap.drawRoute(bestRoute.path, options.accessible);
        }
        break;
      }
      case 'least-crowded': {
        const leastCrowded = this.router.findLeastCrowded('concourse', densities);
        if (leastCrowded) {
          this.nav.switchTo('chat');
          this.chat.sendMessage(`How crowded is ${leastCrowded.name}?`);
        }
        break;
      }
      case 'find-route': {
        const from = $('route-from')?.value || this.userLocation;
        const to = $('route-to')?.value;
        if (!to) return;
        
        // Update user location
        this.userLocation = from;
        this.chat.userLocation = from;
        
        const route = this.router.findRoute(from, to, densities, options);
        renderRouteResult($('route-result-container'), route);
        this.heatmap.drawRoute(route.path, options.accessible);
        break;
      }
      case 'planner-add': {
        const select = $('planner-dest-select');
        if (!select || !select.value) return;
        if (this.plannerDestinations.length >= 5) return;
        if (this.plannerDestinations.includes(select.value)) return;
        
        this.plannerDestinations.push(select.value);
        this._updatePlannerList();
        select.value = '';
        break;
      }
      case 'planner-optimize': {
        if (this.plannerDestinations.length < 2) return;
        
        const queues = this.simulator.getAllQueueLengths();
        const phase = this.simulator.getCurrentPhase();
        // Compute predictions once instead of per-destination (was O(n×m), now O(m))
        const predictions = this.waitEngine.predictAll(queues, phase);
        const waitTimes = {};
        this.plannerDestinations.forEach(id => {
          const pred = predictions.find(p => p.zone === id);
          if (pred) waitTimes[id] = pred.waitMinutes;
        });

        const plan = this.planner.optimize(
          this.userLocation, 
          this.plannerDestinations, 
          densities, 
          waitTimes, 
          options
        );
        renderPlannerResult($('planner-result-container'), plan);
        
        // Draw the optimized route on the map
        if (plan.orderedStops.length > 0) {
          const fullPath = [this.userLocation];
          plan.orderedStops.forEach(stop => {
            if (stop.route) {
              fullPath.push(...stop.route.path.slice(1));
            }
          });
          this.heatmap.drawRoute(fullPath, options.accessible);
        }
        break;
      }
      case 'planner-clear': {
        this.plannerDestinations = [];
        this._updatePlannerList();
        const resultContainer = $('planner-result-container');
        if (resultContainer) resultContainer.innerHTML = '';
        this.heatmap.clearRoute();
        break;
      }
    }
  }

  // ── Panel Update Methods ─────────────────────

  _updateQueuesPanel(data) {
    const container = $('queues-content');
    if (!container) return;

    const queues = data.queues || this.simulator.getAllQueueLengths();
    const phase = this.simulator.getCurrentPhase();
    const predictions = this.waitEngine.predictAll(queues, phase);
    renderQueuePanel(container, predictions);
  }

  _updateAlertsPanel() {
    const container = $('alerts-content');
    if (!container) return;

    const alerts = this.alertEngine.getActiveAlerts();
    renderAlertsPanel(container, alerts, (alertId) => {
      this.alertEngine.dismissAlert(alertId);
      this._updateAlertsPanel();
    });
  }

  _updateHeaderStats(data) {
    const densities = data.densities;
    const values = Object.values(densities);
    const avg = values.reduce((s, v) => s + v, 0) / values.length;
    
    const avgEl = $('avg-density');
    if (avgEl) {
      avgEl.textContent = `${Math.round(avg * 100)}%`;
    }
  }

  // ── Helper Methods ─────────────────────

  _populateSelects() {
    const filteredZones = zones.filter(z => z.type !== 'field');
    
    const routeFrom = $('route-from');
    const routeTo = $('route-to');
    const plannerDest = $('planner-dest-select');

    if (routeFrom) {
      populateZoneSelect(routeFrom, filteredZones, 'Your location...');
      routeFrom.value = this.userLocation;
    }
    if (routeTo) populateZoneSelect(routeTo, filteredZones, 'Destination...');
    if (plannerDest) populateZoneSelect(plannerDest, filteredZones, 'Add a stop...');
  }

  _updatePlannerList() {
    const list = $('planner-destinations-list');
    if (!list) return;

    list.innerHTML = '';
    this.plannerDestinations.forEach((destId, i) => {
      const zone = zones.find(z => z.id === destId);
      if (!zone) return;

      const item = document.createElement('div');
      item.className = 'planner-item';
      item.style.marginBottom = 'var(--space-2)';

      // Build safely without innerHTML to prevent injection
      const numEl = document.createElement('div');
      numEl.className = 'planner-item__number';
      numEl.textContent = i + 1;

      const infoEl = document.createElement('div');
      infoEl.className = 'planner-item__info';
      const nameEl = document.createElement('div');
      nameEl.className = 'planner-item__name';
      nameEl.textContent = zone.name;
      infoEl.appendChild(nameEl);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'planner-item__remove';
      removeBtn.setAttribute('aria-label', `Remove ${zone.name}`);
      removeBtn.textContent = '✕';
      removeBtn.addEventListener('click', () => {
        this.plannerDestinations.splice(i, 1);
        this._updatePlannerList();
      });

      item.appendChild(numEl);
      item.appendChild(infoEl);
      item.appendChild(removeBtn);
      list.appendChild(item);
    });
  }
}

// ── Bootstrap ───────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const app = new VenueFlowApp();
  app.init();
  
  // Expose for debugging
  window.__venueflow = app;
});
