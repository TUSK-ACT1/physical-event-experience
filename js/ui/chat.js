/* ============================================
   VenueFlow — AI Chat Assistant
   Rule-based NLP with live data responses
   ============================================ */

import { zones, facilities } from '../data/stadium.js';
import { createElement, getZoneIcon, formatTime, formatDensity, sanitizeHtml } from '../utils/helpers.js';

/**
 * ChatAssistant — keyword-based chat that answers questions
 * using real-time simulation data.
 * 
 * Supported intents:
 * - "where is [place]" → location info
 * - "how long" / "wait time" → queue predictions
 * - "best route" / "how to get to" → routing
 * - "crowded" / "busy" → congestion info
 * - "when should I" / "best time" → timing advice
 * - "nearest [type]" → find closest facility
 * - "help" → list capabilities
 */
export class ChatAssistant {
  constructor(containerEl, inputEl, sendBtnEl) {
    // Guard: all DOM elements are required
    if (!containerEl || !inputEl || !sendBtnEl) {
      console.error('ChatAssistant: missing required DOM elements');
      return;
    }

    this.container = containerEl;   // Messages container
    this.input = inputEl;           // Text input
    this.sendBtn = sendBtnEl;       // Send button
    this._isSending = false;        // Throttle flag to prevent rapid sends

    // Data providers (set by app.js)
    this.getSimulator = null;
    this.getRouter = null;
    this.getWaitEngine = null;
    this.getAlertEngine = null;
    this.getPlannerEngine = null;
    this.userLocation = 'gate-n';   // Default user location

    // Maximum input length to prevent abuse
    this.MAX_INPUT_LENGTH = 300;

    // Quick suggestions after each response
    this.suggestions = [
      'Where is the nearest restroom?',
      'How crowded is the food court?',
      'What\'s the fastest exit?',
      'Best time to visit merch store?',
      'Show me wait times'
    ];

    this._bindEvents();
    this._addWelcomeMessage();
  }

  /**
   * Bind input events.
   */
  _bindEvents() {
    this.sendBtn.addEventListener('click', () => this._handleSend());
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this._handleSend();
      }
    });
  }

  /**
   * Handle send button click.
   */
  _handleSend() {
    if (this._isSending) return; // throttle rapid sends
    let text = this.input.value.trim();
    if (!text) return;

    // Enforce max input length
    if (text.length > this.MAX_INPUT_LENGTH) {
      text = text.substring(0, this.MAX_INPUT_LENGTH);
    }

    this._isSending = true;
    this._addUserMessage(text);
    this.input.value = '';

    // Show typing indicator then respond
    this._showTyping();
    
    const delay = 400 + Math.random() * 600;  // Simulate thinking
    setTimeout(() => {
      this._hideTyping();
      const response = this._processQuery(text);
      this._addAssistantMessage(response);
      this._addSuggestions();
      this._isSending = false;
    }, delay);
  }

  /**
   * Process user query and generate response.
   * Pattern-matches keywords to determine intent.
   */
  _processQuery(query) {
    const q = query.toLowerCase().trim();

    // Intent: Help / capabilities
    if (q.includes('help') || q.includes('what can you') || q === 'hi' || q === 'hello') {
      return this._helpResponse();
    }

    // Intent: Where is / find / location
    if (q.includes('where') || q.includes('find') || q.includes('locate')) {
      return this._locationResponse(q);
    }

    // Intent: Wait time / how long / queue
    if (q.includes('wait') || q.includes('queue') || q.includes('how long')) {
      return this._waitTimeResponse(q);
    }

    // Intent: Route / how to get / navigate / path
    if (q.includes('route') || q.includes('get to') || q.includes('navigate') || q.includes('path') || q.includes('way to')) {
      return this._routeResponse(q);
    }

    // Intent: Crowded / busy / congestion / density
    if (q.includes('crowd') || q.includes('busy') || q.includes('congest') || q.includes('density') || q.includes('packed')) {
      return this._crowdResponse(q);
    }

    // Intent: Best time / when should I
    if (q.includes('best time') || q.includes('when should') || q.includes('when to')) {
      return this._timingResponse(q);
    }

    // Intent: Nearest facility
    if (q.includes('nearest') || q.includes('closest')) {
      return this._nearestResponse(q);
    }

    // Intent: Exit / leave
    if (q.includes('exit') || q.includes('leave') || q.includes('go out')) {
      return this._exitResponse();
    }

    // Intent: Food / eat
    if (q.includes('food') || q.includes('eat') || q.includes('hungry') || q.includes('drink')) {
      return this._foodResponse();
    }

    // Intent: Restroom / bathroom / toilet
    if (q.includes('restroom') || q.includes('bathroom') || q.includes('toilet') || q.includes('washroom')) {
      return this._restroomResponse();
    }

    // Intent: Alerts / warnings
    if (q.includes('alert') || q.includes('warning') || q.includes('danger')) {
      return this._alertsResponse();
    }

    // Intent: Status / overview
    if (q.includes('status') || q.includes('overview') || q.includes('summary')) {
      return this._overviewResponse();
    }

    // Default: didn't understand
    return this._defaultResponse(query);
  }

  // ── Response Generators ─────────────────────

  _helpResponse() {
    return `👋 Hi! I'm your <strong>VenueFlow Assistant</strong>. I can help with:\n\n` +
      `• <strong>Find places</strong> — "Where is the food court?"\n` +
      `• <strong>Wait times</strong> — "How long is the restroom queue?"\n` +
      `• <strong>Routes</strong> — "Best route to South Gate"\n` +
      `• <strong>Crowds</strong> — "What's the most crowded area?"\n` +
      `• <strong>Timing</strong> — "Best time to get food?"\n` +
      `• <strong>Nearest</strong> — "Nearest restroom"\n` +
      `• <strong>Exits</strong> — "Fastest way out"\n\n` +
      `Just ask me anything about the venue! 🏟️`;
  }

  _locationResponse(q) {
    const matchedZone = this._findZoneInQuery(q);
    if (matchedZone) {
      const density = this._getDensity(matchedZone.id);
      const level = this._getDensityLevel(density);
      return `${getZoneIcon(matchedZone.type)} <strong>${matchedZone.name}</strong> is located in the ${this._getCardinalDirection(matchedZone)} section of the stadium.\n\n` +
        `Current status: <span class="data-highlight">${level}</span> density (${formatDensity(density)})\n` +
        `Capacity: ${matchedZone.capacity.toLocaleString()} people\n` +
        `${matchedZone.accessible ? '♿ Accessible' : '⚠️ Not wheelchair accessible (requires stairs)'}`;
    }
    return `I couldn't identify that location. Try asking about specific areas like "North Gate", "Food Court", "Restrooms", or "VIP Lounge".`;
  }

  _waitTimeResponse(q) {
    if (!this.getWaitEngine || !this.getSimulator) return 'Wait time data is loading...';

    const waitEngine = this.getWaitEngine();
    const sim = this.getSimulator();
    const queues = sim.getAllQueueLengths();
    const phase = sim.getCurrentPhase();

    // Check if asking about specific facility type
    let type = null;
    if (q.includes('food') || q.includes('eat')) type = 'food';
    else if (q.includes('restroom') || q.includes('bathroom') || q.includes('toilet')) type = 'restroom';
    else if (q.includes('gate') || q.includes('entry') || q.includes('exit')) type = 'gate';
    else if (q.includes('merch')) type = 'merch';

    if (type) {
      const best = waitEngine.getBest(type, queues, phase);
      if (best) {
        return `${this._facilityIcon(type)} <strong>${best.facilityName}</strong> has the shortest ${type} wait:\n\n` +
          `⏱️ Wait: <span class="data-highlight">${best.waitDisplay}</span>\n` +
          `👥 In queue: ${best.queueLength} people\n` +
          `📊 Confidence: ${best.confidence}%\n` +
          `${best.trend === 'up' ? '📈 Queue is growing' : best.trend === 'down' ? '📉 Queue is shrinking' : '➡️ Queue is stable'}`;
      }
    }

    // General wait time overview
    const allWaits = waitEngine.predictAll(queues, phase).slice(0, 5);
    let msg = `⏱️ <strong>Current Wait Times</strong> (top 5):\n\n`;
    allWaits.forEach(w => {
      msg += `${this._facilityIcon(w.facilityType)} ${w.facilityName}: <span class="data-highlight">${w.waitDisplay}</span> (${w.confidence}% conf.)\n`;
    });
    return msg;
  }

  _routeResponse(q) {
    const matchedZone = this._findZoneInQuery(q);
    if (matchedZone && this.getRouter && this.getSimulator) {
      const router = this.getRouter();
      const sim = this.getSimulator();
      const route = router.findRoute(this.userLocation, matchedZone.id, sim.getAllDensities());
      
      if (route.path.length === 0) {
        return `❌ No route found to ${matchedZone.name}. There may be no accessible path available.`;
      }

      let msg = `🗺️ <strong>Route to ${matchedZone.name}</strong>\n\n`;
      msg += `⏱️ Estimated time: <span class="data-highlight">${formatTime(route.totalTime)}</span>\n`;
      msg += `📍 ${route.path.length} zones to traverse\n\n`;
      
      route.steps.forEach((step, i) => {
        const icon = step.isStart ? '🟢' : step.isEnd ? '🏁' : '→';
        msg += `${icon} ${step.zoneName}`;
        if (!step.isStart) msg += ` (${formatTime(step.travelTime)})`;
        if (step.densityLevel === 'high' || step.densityLevel === 'critical') {
          msg += ` ⚠️`;
        }
        msg += `\n`;
      });

      if (route.warnings.length > 0) {
        msg += `\n${route.warnings.join('\n')}`;
      }

      return msg;
    }
    return `🗺️ Tell me where you want to go! For example, "Route to East Food Court" or "How to get to South Gate".`;
  }

  _crowdResponse(q) {
    if (!this.getSimulator) return 'Crowd data is loading...';
    const sim = this.getSimulator();
    const densities = sim.getAllDensities();
    
    // Check if asking about specific zone
    const matchedZone = this._findZoneInQuery(q);
    if (matchedZone) {
      const d = densities[matchedZone.id] || 0;
      const trend = sim.getDensityTrend(matchedZone.id);
      const trendText = trend > 0.03 ? 'increasing 📈' : trend < -0.03 ? 'decreasing 📉' : 'stable ➡️';
      return `${getZoneIcon(matchedZone.type)} <strong>${matchedZone.name}</strong>\n\n` +
        `Density: <span class="data-highlight">${formatDensity(d)}</span> (${this._getDensityLevel(d)})\n` +
        `Trend: ${trendText}\n` +
        `${d > 0.7 ? '⚠️ Consider avoiding this area or waiting a few minutes.' : '✅ Manageable crowd levels.'}`;
    }

    // General overview — find most and least crowded
    const sorted = Object.entries(densities)
      .filter(([id]) => id !== 'field')
      .sort((a, b) => b[1] - a[1]);
    
    const most = sorted.slice(0, 3);
    const least = sorted.slice(-3).reverse();

    let msg = `📊 <strong>Crowd Overview</strong>\n\n`;
    msg += `🔴 <strong>Most Crowded:</strong>\n`;
    most.forEach(([id, d]) => {
      const zone = zones.find(z => z.id === id);
      msg += `  ${zone?.name || id}: <span class="data-highlight">${formatDensity(d)}</span>\n`;
    });
    msg += `\n🟢 <strong>Least Crowded:</strong>\n`;
    least.forEach(([id, d]) => {
      const zone = zones.find(z => z.id === id);
      msg += `  ${zone?.name || id}: <span class="data-highlight">${formatDensity(d)}</span>\n`;
    });

    return msg;
  }

  _timingResponse(q) {
    if (!this.getAlertEngine || !this.getSimulator) return 'Timing data is loading...';
    
    const matchedZone = this._findZoneInQuery(q);
    const alertEngine = this.getAlertEngine();
    const sim = this.getSimulator();

    if (matchedZone) {
      const advice = alertEngine.getBestTimeToMove(matchedZone.id, sim);
      return `⏰ <strong>Best Time for ${matchedZone.name}</strong>\n\n` +
        `Recommendation: <span class="data-highlight">${advice.recommendation}</span>\n` +
        `${advice.message}\n` +
        `📊 Confidence: ${advice.confidence}%`;
    }

    return `⏰ Tell me which area you're asking about! For example, "Best time to visit food court" or "When should I go to the restroom?"`;
  }

  _nearestResponse(q) {
    if (!this.getRouter || !this.getSimulator) return 'Location data is loading...';

    let type = 'restroom';
    if (q.includes('food') || q.includes('eat')) type = 'food';
    else if (q.includes('gate') || q.includes('exit')) type = 'gate';
    else if (q.includes('merch') || q.includes('shop') || q.includes('store')) type = 'merch';

    const router = this.getRouter();
    const sim = this.getSimulator();
    const result = router.findNearest(this.userLocation, type, sim.getAllDensities());

    if (result.zone && result.route) {
      return `📍 <strong>Nearest ${type}: ${result.zone.name}</strong>\n\n` +
        `⏱️ Travel time: <span class="data-highlight">${formatTime(result.route.totalTime)}</span>\n` +
        `📊 Density: ${formatDensity(sim.getDensity(result.zone.id))}\n` +
        `${result.zone.accessible ? '♿ Accessible' : '⚠️ Stairs required'}`;
    }

    return `Couldn't find a nearby ${type}. Try specifying "nearest restroom" or "nearest food court".`;
  }

  _exitResponse() {
    if (!this.getRouter || !this.getSimulator) return 'Route data is loading...';

    const router = this.getRouter();
    const sim = this.getSimulator();
    const densities = sim.getAllDensities();
    
    const gates = zones.filter(z => z.type === 'gate');
    let bestGate = null;
    let bestRoute = null;
    let bestTime = Infinity;

    gates.forEach(gate => {
      const route = router.findRoute(this.userLocation, gate.id, densities);
      if (route.totalTime < bestTime) {
        bestTime = route.totalTime;
        bestRoute = route;
        bestGate = gate;
      }
    });

    if (bestGate && bestRoute) {
      return `🚪 <strong>Fastest Exit: ${bestGate.name}</strong>\n\n` +
        `⏱️ Estimated time: <span class="data-highlight">${formatTime(bestRoute.totalTime)}</span>\n` +
        `📍 Via: ${bestRoute.path.map(id => zones.find(z => z.id === id)?.name || id).join(' → ')}\n` +
        `${bestRoute.warnings.length > 0 ? '\n' + bestRoute.warnings.join('\n') : ''}`;
    }

    return 'Unable to calculate exit route at this time.';
  }

  _foodResponse() {
    return this._waitTimeResponse('food wait');
  }

  _restroomResponse() {
    return this._nearestResponse('nearest restroom');
  }

  _alertsResponse() {
    if (!this.getAlertEngine) return 'Alert system is loading...';
    
    const alertEngine = this.getAlertEngine();
    const alerts = alertEngine.getActiveAlerts();
    
    if (alerts.length === 0) {
      return `✅ <strong>No Active Alerts</strong>\n\nAll areas are operating normally. Enjoy the event! 🎉`;
    }

    let msg = `🚨 <strong>${alerts.length} Active Alert${alerts.length > 1 ? 's' : ''}</strong>\n\n`;
    alerts.forEach(alert => {
      msg += `${alert.title}\n${alert.message}\n\n`;
    });

    return msg;
  }

  _overviewResponse() {
    if (!this.getSimulator) return 'System is loading...';
    
    const sim = this.getSimulator();
    const phase = sim.getCurrentPhase();
    const densities = sim.getAllDensities();
    const avgDensity = Object.values(densities).reduce((s, v) => s + v, 0) / Object.values(densities).length;

    return `📋 <strong>Stadium Overview</strong>\n\n` +
      `🎬 Event Phase: <span class="data-highlight">${phase.name}</span>\n` +
      `📊 Avg. Density: <span class="data-highlight">${formatDensity(avgDensity)}</span>\n` +
      `🏟️ Peak Mode: <span class="data-highlight">${sim.peakMode ? 'ON' : 'OFF'}</span>\n` +
      `⏱️ Simulation Tick: ${sim.tickCount}`;
  }

  _defaultResponse(query) {
    // Sanitize user input before reflecting back to prevent XSS
    const safeQuery = sanitizeHtml(query);
    return `🤔 I'm not sure how to answer "${safeQuery}".\n\n` +
      `Try asking about:\n` +
      `• Crowd levels — "How crowded is the north stand?"\n` +
      `• Wait times — "Wait time at food court"\n` +
      `• Routes — "Best route to south gate"\n` +
      `• Timing — "Best time to visit restroom"\n\n` +
      `Or type <strong>help</strong> for all my capabilities.`;
  }

  // ── Query Helpers ─────────────────────

  _findZoneInQuery(q) {
    // Try to match zone names in the query
    let bestMatch = null;
    let bestScore = 0;

    zones.forEach(zone => {
      const nameLower = zone.name.toLowerCase();
      const words = nameLower.split(' ');
      
      // Check full name match
      if (q.includes(nameLower)) {
        const score = nameLower.length;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = zone;
        }
        return;
      }

      // Check partial matches (at least 2 significant words)
      let matchedWords = 0;
      words.forEach(word => {
        if (word.length > 2 && q.includes(word)) matchedWords++;
      });

      if (matchedWords >= 1) {
        const score = matchedWords;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = zone;
        }
      }
    });

    // Also check for type-based queries
    if (!bestMatch) {
      if (q.includes('vip')) bestMatch = zones.find(z => z.type === 'vip');
      else if (q.includes('food court') || q.includes('food')) bestMatch = zones.find(z => z.type === 'food');
      else if (q.includes('restroom') || q.includes('toilet') || q.includes('bathroom')) bestMatch = zones.find(z => z.type === 'restroom');
      else if (q.includes('merch') || q.includes('shop') || q.includes('merchandise')) bestMatch = zones.find(z => z.type === 'merch');
    }

    return bestMatch;
  }

  _getDensity(zoneId) {
    if (this.getSimulator) {
      return this.getSimulator().getDensity(zoneId);
    }
    return 0;
  }

  _getDensityLevel(density) {
    if (density < 0.3) return 'Low';
    if (density < 0.55) return 'Moderate';
    if (density < 0.75) return 'High';
    return 'Critical';
  }

  _getCardinalDirection(zone) {
    if (zone.y < 100) return 'north';
    if (zone.y > 200) return 'south';
    if (zone.x > 250) return 'east';
    if (zone.x < 150) return 'west';
    return 'central';
  }

  _facilityIcon(type) {
    return { food: '🍔', restroom: '🚻', gate: '🎫', merch: '🛍️' }[type] || '📍';
  }

  // ── DOM Operations ─────────────────────

  _addWelcomeMessage() {
    this._addAssistantMessage(
      `👋 Welcome to <strong>VenueFlow Assistant!</strong>\n\n` +
      `I can help you navigate the stadium, check wait times, find the best routes, and avoid crowds.\n\n` +
      `Try asking me something, or tap a suggestion below! 🏟️`
    );
    this._addSuggestions();
  }

  _addUserMessage(text) {
    const msg = createElement('div', { className: 'chat-message chat-message--user' },
      createElement('div', { className: 'chat-message__bubble', innerHTML: this._escapeHtml(text) }),
      createElement('div', { className: 'chat-message__avatar' }, '👤')
    );
    this.container.appendChild(msg);
    this._scrollToBottom();
  }

  _addAssistantMessage(html) {
    // Convert newlines to <br>
    const formatted = html.replace(/\n/g, '<br>');
    
    const msg = createElement('div', { className: 'chat-message chat-message--assistant' },
      createElement('div', { className: 'chat-message__avatar' }, '🤖'),
      createElement('div', { className: 'chat-message__bubble', innerHTML: formatted })
    );
    this.container.appendChild(msg);
    this._scrollToBottom();
  }

  _addSuggestions() {
    // Remove old suggestions
    const oldSuggestions = this.container.querySelector('.chat-suggestions');
    if (oldSuggestions) oldSuggestions.remove();

    // Pick 3 random suggestions
    const shuffled = [...this.suggestions].sort(() => Math.random() - 0.5).slice(0, 3);
    
    const container = createElement('div', { className: 'chat-suggestions' });
    shuffled.forEach(text => {
      const chip = createElement('button', { 
        className: 'chat-suggestion',
        onClick: () => {
          this.input.value = text;
          this._handleSend();
        }
      }, text);
      container.appendChild(chip);
    });

    this.container.appendChild(container);
    this._scrollToBottom();
  }

  _showTyping() {
    const typing = createElement('div', { 
      className: 'chat-message chat-message--assistant',
      id: 'typing-indicator'
    },
      createElement('div', { className: 'chat-message__avatar' }, '🤖'),
      createElement('div', { className: 'typing-indicator' },
        createElement('div', { className: 'typing-indicator__dot' }),
        createElement('div', { className: 'typing-indicator__dot' }),
        createElement('div', { className: 'typing-indicator__dot' })
      )
    );
    this.container.appendChild(typing);
    this._scrollToBottom();
  }

  _hideTyping() {
    const typing = document.getElementById('typing-indicator');
    if (typing) typing.remove();
  }

  _scrollToBottom() {
    this.container.scrollTop = this.container.scrollHeight;
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Send a message programmatically (from quick actions).
   */
  sendMessage(text) {
    this.input.value = text;
    this._handleSend();
  }
}
