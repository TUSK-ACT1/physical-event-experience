# 🏟️ VenueFlow — Smart Stadium Experience

> **Improving attendee experience in large stadiums through real-time crowd intelligence, AI-powered navigation, and predictive analytics.**

![License](https://img.shields.io/badge/license-MIT-blue)
![Size](https://img.shields.io/badge/size-<150KB-green)
![Tech](https://img.shields.io/badge/tech-Vanilla%20JS-yellow)

---

## 📋 Problem

Navigating large stadiums during live events is frustrating:
- **Long queues** at food courts, restrooms, and gates with no visibility into wait times
- **Congested corridors** where thousands funnel through the same paths
- **No real-time information** about which areas are busy or clear
- **Missed event moments** because attendees are stuck in crowds
- **Accessibility challenges** for people who need step-free routes

## 💡 Solution

**VenueFlow** is a lightweight, mobile-first web application that provides real-time crowd intelligence to stadium attendees. Using simulated sensor data, it:

1. **Visualizes** live crowd density on an interactive heatmap
2. **Routes** attendees through the fastest (not shortest) paths
3. **Predicts** queue wait times with confidence scores
4. **Alerts** users before zones become critically crowded
5. **Assists** via an AI chat interface that answers venue questions

---

## ✨ Features

### Core Features
| Feature | Description |
|---------|-------------|
| 🗺️ **Live Crowd Heatmap** | Interactive SVG stadium map with zone-based density visualization updated every 3 seconds. Color scale from green (low) → yellow (moderate) → red (critical). |
| 🧭 **Smart Routing** | Congestion-weighted Dijkstra pathfinding. Routes around crowded zones, not through them. Formula: `weight = baseTime × (1 + 2.5 × density²)` |
| ⏱️ **Wait Time Prediction** | M/M/c queueing model for food courts, restrooms, gates, and merch. Includes confidence scores and trend indicators. |
| 🤖 **AI Assistant** | Rule-based NLP chat that answers questions using live simulation data. 12+ supported query types. |
| 🚨 **Predictive Alerts** | Detects rising congestion trends and warns users before zones hit critical levels. Linear trend extrapolation with auto-resolve. |

### Mini Features
| Feature | Description |
|---------|-------------|
| ⏰ **Best Time to Move** | Analyzes density trends to suggest optimal timing for zone traversal |
| 🗂️ **Multi-Destination Planning** | TSP nearest-neighbor heuristic optimizes visit sequence for up to 5 stops |
| 🔥 **Peak Mode Toggle** | Simulates rush scenarios by amplifying all density/queue values by 1.5x |
| ♿ **Accessibility Mode** | Filters out routes with stairs, highlights accessible paths and facilities |
| 📊 **Confidence Indicators** | Coefficient-of-variation based confidence bars on all predictions |
| ⚡ **Quick Action Buttons** | One-tap shortcuts: Nearest Restroom, Best Food, Fastest Exit, Least Crowded |

---

## 🏗️ Architecture

```
physical-event-experience/
├── index.html                  # SPA shell (single page application)
├── css/
│   ├── variables.css           # Design tokens (colors, spacing, typography)
│   ├── base.css                # CSS reset, global styles, a11y utilities
│   ├── layout.css              # App shell grid, navigation, responsive
│   ├── components.css          # Cards, badges, buttons, toggles, meters
│   ├── heatmap.css             # SVG stadium map styling
│   ├── chat.css                # Chat bubble UI
│   └── animations.css          # Keyframes, micro-interactions
├── js/
│   ├── app.js                  # Entry point — wires everything together
│   ├── data/
│   │   ├── stadium.js          # Stadium graph: 20 zones, edges, facilities
│   │   └── simulator.js        # Mock real-time data engine (3s intervals)
│   ├── engine/
│   │   ├── heatmap.js          # Density → color mapping, SVG rendering
│   │   ├── routing.js          # Modified Dijkstra (congestion-weighted)
│   │   ├── waittime.js         # M/M/c queue model with confidence
│   │   ├── alerts.js           # Trend detection + predictive warnings
│   │   └── planner.js          # Multi-destination TSP optimizer
│   ├── ui/
│   │   ├── navigation.js       # Tab-based SPA controller (keyboard nav)
│   │   ├── chat.js             # AI chat (keyword NLP + live data)
│   │   ├── controls.js         # Toggle switches, quick actions
│   │   └── renderer.js         # DOM rendering for panels
│   ├── utils/
│   │   └── helpers.js          # Formatters, DOM utilities, sanitization
│   └── tests/
│       └── validate.js         # Browser-based validation suite (75 tests)
├── workers/
│   └── venueflow-worker.js     # Cloudflare Worker API (demo/reference)
└── README.md
```

### Data Flow
```
Simulator (3s tick)
    ├── Updates zone densities (random walk + phase bias)
    ├── Updates facility queues (density-driven)
    │
    ├──▶ HeatmapEngine → SVG color/opacity updates
    ├──▶ WaitTimeEngine → Queue predictions + confidence
    ├──▶ AlertEngine → Trend analysis → Alert generation
    │
    └──▶ UI Renderer → DOM updates for active panel
```

---

## 🛡️ Quality Engineering

### Security
- **Content Security Policy** — CSP meta tag restricts script/style/font sources
- **XSS Prevention** — `sanitizeHtml()` utility escapes all user-facing dynamic content
- **Input Length Limits** — Chat capped at 300 chars (HTML + JS enforced)
- **Safe DOM Construction** — Planner uses `textContent` instead of `innerHTML` for zone names
- **Send Throttling** — Chat prevents rapid duplicate sends

### Accessibility (WCAG 2.1)
- **Skip Navigation** — Hidden skip-to-content link for keyboard users
- **ARIA Roles** — `role="tablist"`, `role="tab"`, `aria-selected` on all navigation
- **Keyboard Navigation** — Arrow keys cycle between tabs with proper focus management
- **Screen Reader Support** — `aria-live="polite"` on alerts, `aria-label` on all interactive elements
- **Reduced Motion** — `prefers-reduced-motion` media query disables all animations
- **High Contrast Mode** — `prefers-contrast: high` increases glass opacity for readability
- **Focus Indicators** — Enhanced `focus-visible` ring with glow on all interactive elements
- **Label Association** — All `<select>` and `<input>` elements linked via `for`/`id`

### Robustness
- **Input Validation** — `formatTime`, `formatDensity`, `timeAgo` handle NaN/Infinity/negative/non-number inputs
- **Zone ID Validation** — Routing engine validates source/destination before running Dijkstra
- **Null-Safe DOM** — `createElement()` skips null children; ChatAssistant validates all DOM elements
- **Error Boundaries** — `app.init()` wrapped in try/catch with console.error
- **Lifecycle Methods** — Simulator exposes `destroy()` and `reset()` for clean teardown

### Efficiency
- **O(1) Zone Lookups** — Routing engine pre-builds a `Map` instead of using `Array.find()`
- **Deduplicated Calculations** — Heatmap computes color/opacity once per zone per tick (was 2×)
- **Density Cache** — Heatmap stores density values in a Map (replaced fragile DOM text parsing)
- **Hoisted Predictions** — Planner calls `predictAll()` once instead of per-destination
- **Event Delegation** — Quick action buttons use single parent listener (replaces N individual)

### Testing
- **75 Browser Tests** — Validates helpers, routing, simulator, wait-time, planner, and DOM accessibility
- **Run via console**: `import('./js/tests/validate.js').then(m => m.runAll())`

---

## 🔧 Tech Stack

| Layer | Technology |
|-------|-----------|
| Structure | HTML5 (semantic, single page) |
| Styling | Vanilla CSS (CSS custom properties, glassmorphism) |
| Logic | Vanilla JavaScript (ES modules) |
| Backend (Demo) | Cloudflare Workers (reference implementation) |
| Fonts | Google Fonts — Inter |
| Data | Mock JSON (procedurally generated) |

**Total size: ~150 KB** 

---

## 🚀 Getting Started

### Run Locally

1. Clone the repository
2. Serve with any static file server:

```bash
# Using Python
python -m http.server 8000

# Using Node.js
npx serve .

# Using PHP
php -S localhost:8000
```

3. Open `http://localhost:8000` in your browser

> **Note:** ES modules require a server; opening `index.html` directly via `file://` won't work due to CORS.

### Deploy to Cloudflare Workers

1. Install Wrangler: `npm install -g wrangler`
2. Configure `wrangler.toml` pointing to `workers/venueflow-worker.js`
3. Run `wrangler publish`

---

## 🧠 Key Algorithms

### Congestion-Weighted Routing
```
edgeWeight = baseTime × (1 + 2.5 × density²)
```
The quadratic density factor ensures that at low congestion (30%), the impact is mild (+22%), but at high congestion (80%), the impact is severe (+160%). This makes the algorithm strongly prefer less congested routes.

### Wait Time Prediction (M/M/c simplified)
```
waitTime = (queueLength / servers) × avgServiceTime × phaseMultiplier
confidence = clamp(0.5, 1.0, 1 - coefficient_of_variation)
```

### Alert Triggering
```
IF Δdensity > 0.12 over 30s window AND currentDensity > 0.45:
    GENERATE WARNING
IF currentDensity > 0.75:
    GENERATE CRITICAL ALERT
IF currentDensity < 0.40:
    AUTO-RESOLVE
```

### Multi-Destination Optimization
Nearest-neighbor TSP heuristic that factors in both travel time and current wait time at each destination.

---

## 📐 Assumptions

1. **Mock Data**: All crowd data is simulated. In production, this would come from IoT sensors (camera counts, Wi-Fi probe requests, turnstile data).
2. **Stadium Layout**: A fictional oval stadium with 20 zones. Real deployment would use actual venue blueprints.
3. **Event Phases**: Simulated event lifecycle (pre-event → entry rush → live → halftime → second half → exit rush → post-event).
4. **User Location**: Defaults to North Gate. In production, this would use device GPS or Bluetooth beacons.
5. **Single Venue**: Designed for one stadium. Multi-venue support would require a venue selector.
6. **Queue Model**: Simplified M/M/c without arrival rate modeling. Real systems would use more sophisticated queueing theory.

---

## 🔮 Future Scope

- **Real Sensor Integration** — Connect to IoT platforms (camera feeds, BLE beacons, turnstile counts)
- **GPS-Based Location** — Auto-detect user position using device GPS and indoor positioning
- **Machine Learning** — Replace rule-based chat with LLM, replace linear trend prediction with LSTM/prophet models
- **Social Features** — Group coordination ("Meet at Gate N in 5 min")
- **Ticketing Integration** — Personalized routes based on seat assignment
- **Push Notifications** — Send alerts via service workers even when app is backgrounded
- **Multi-Language** — i18n support for international venues
- **Offline Mode** — Service worker caching for intermittent connectivity in dense venues
- **AR Wayfinding** — Augmented reality arrows overlaid on camera feed
- **Analytics Dashboard** — Venue operator view with historical patterns and capacity planning

---

## 📄 License

MIT License — free for educational and commercial use.

---

Built with ❤️ for smarter stadiums.