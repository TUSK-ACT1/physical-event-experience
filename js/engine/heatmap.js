/* ============================================
   VenueFlow — Heatmap Engine
   Maps density values to colors and updates SVG
   ============================================ */

import { zones, zoneShapes } from '../data/stadium.js';

/**
 * Density-to-color mapping.
 * Interpolates between green → yellow → red based on density value.
 */
function densityToColor(density) {
  // Clamp
  const d = Math.max(0, Math.min(1, density));
  
  let r, g, b;
  
  if (d < 0.33) {
    // Green (#10B981) → Yellow (#F59E0B)
    const t = d / 0.33;
    r = Math.round(16 + (245 - 16) * t);
    g = Math.round(185 + (158 - 185) * t);
    b = Math.round(129 + (11 - 129) * t);
  } else if (d < 0.66) {
    // Yellow (#F59E0B) → Orange-Red (#EF4444)
    const t = (d - 0.33) / 0.33;
    r = Math.round(245 + (239 - 245) * t);
    g = Math.round(158 + (68 - 158) * t);
    b = Math.round(11 + (68 - 11) * t);
  } else {
    // Red (#EF4444) → Deep Red (#DC2626)
    const t = (d - 0.66) / 0.34;
    r = Math.round(239 + (220 - 239) * t);
    g = Math.round(68 + (38 - 68) * t);
    b = Math.round(68 + (38 - 68) * t);
  }
  
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Calculate fill opacity based on density.
 * Higher density = more opaque to draw attention.
 */
function densityToOpacity(density) {
  return 0.25 + density * 0.5;  // Range: 0.25 to 0.75
}

/**
 * Get density level classification.
 */
function getDensityLevel(density) {
  if (density < 0.3) return 'low';
  if (density < 0.55) return 'moderate';
  if (density < 0.75) return 'high';
  return 'critical';
}

/**
 * Get human-readable density label.
 */
function getDensityLabel(density) {
  const level = getDensityLevel(density);
  const labels = {
    low: 'Low',
    moderate: 'Moderate',
    high: 'High',
    critical: 'Critical'
  };
  return labels[level];
}

/**
 * HeatmapEngine — renders and updates the stadium SVG heatmap.
 */
export class HeatmapEngine {
  constructor(svgContainer, popupElement) {
    this.svgContainer = svgContainer;
    this.popup = popupElement;
    this.zoneElements = new Map();
    this._densityCache = new Map();  // Store current density values for reliable access
    this.selectedZone = null;
    this.onZoneClick = null;
    
    this._buildMap();
  }

  /**
   * Build the SVG stadium map with zone polygons.
   */
  _buildMap() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 400 300');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Stadium crowd density heatmap');
    svg.id = 'stadium-map';

    // Background — stadium outline
    const bgPath = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    bgPath.setAttribute('cx', '200');
    bgPath.setAttribute('cy', '150');
    bgPath.setAttribute('rx', '195');
    bgPath.setAttribute('ry', '145');
    bgPath.setAttribute('fill', 'none');
    bgPath.setAttribute('stroke', 'rgba(148, 163, 184, 0.1)');
    bgPath.setAttribute('stroke-width', '1.5');
    svg.appendChild(bgPath);

    // Field / center area (decorative)
    const fieldShape = zoneShapes['field'];
    if (fieldShape) {
      const fieldPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      fieldPath.setAttribute('d', fieldShape.path);
      fieldPath.setAttribute('fill', 'rgba(16, 185, 129, 0.05)');
      fieldPath.setAttribute('stroke', 'rgba(16, 185, 129, 0.2)');
      fieldPath.setAttribute('stroke-width', '1');
      fieldPath.setAttribute('stroke-dasharray', '4 3');
      svg.appendChild(fieldPath);

      // Field label
      const fieldText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      fieldText.setAttribute('x', '200');
      fieldText.setAttribute('y', '150');
      fieldText.classList.add('zone-label');
      fieldText.style.fontSize = '9px';
      fieldText.style.opacity = '0.4';
      fieldText.textContent = '⚽ FIELD';
      svg.appendChild(fieldText);
    }

    // Render each zone
    zones.forEach(zone => {
      if (zone.type === 'field') return; // Already rendered
      
      const shape = zoneShapes[zone.id];
      if (!shape) return;

      // Zone polygon
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', shape.path);
      path.setAttribute('data-zone-id', zone.id);
      path.classList.add('zone', 'zone--low');
      
      // Event listeners
      path.addEventListener('click', (e) => this._onZoneClick(zone, e));
      path.addEventListener('mouseenter', (e) => this._onZoneHover(zone, e));
      path.addEventListener('mouseleave', () => this._onZoneLeave());
      
      svg.appendChild(path);
      this.zoneElements.set(zone.id, path);

      // Zone label
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', zone.x);
      label.setAttribute('y', zone.y - 3);
      label.classList.add('zone-label');
      label.textContent = this._getZoneIcon(zone.type) + ' ' + this._shortName(zone.name);
      svg.appendChild(label);

      // Density sublabel (will be updated)
      const sublabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      sublabel.setAttribute('x', zone.x);
      sublabel.setAttribute('y', zone.y + 8);
      sublabel.classList.add('zone-sublabel');
      sublabel.setAttribute('data-zone-sublabel', zone.id);
      sublabel.textContent = '';
      svg.appendChild(sublabel);
    });

    // Route overlay group (for path drawing)
    const routeGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    routeGroup.id = 'route-overlay';
    svg.appendChild(routeGroup);

    this.svgContainer.appendChild(svg);
    this.svg = svg;
  }

  /**
   * Update all zone visuals based on current densities.
   * @param {Object} densities - Map of zoneId → density (0-1)
   */
  update(densities) {
    Object.entries(densities).forEach(([zoneId, density]) => {
      const el = this.zoneElements.get(zoneId);
      if (!el) return;

      // Cache density for reliable popup access
      this._densityCache.set(zoneId, density);

      // Compute color and opacity once (avoid redundant recalculation)
      const color = densityToColor(density);
      const opacity = densityToOpacity(density);

      // Update fill color and opacity
      el.style.fill = color;
      el.style.fillOpacity = opacity;

      // Update CSS class for animation (critical zones pulse)
      const level = getDensityLevel(density);
      el.classList.remove('zone--low', 'zone--moderate', 'zone--high', 'zone--critical');
      el.classList.add(`zone--${level}`);

      // Update sublabel
      const sublabel = this.svg.querySelector(`[data-zone-sublabel="${zoneId}"]`);
      if (sublabel) {
        sublabel.textContent = `${Math.round(density * 100)}%`;
        sublabel.style.fill = color;
      }
    });
  }

  /**
   * Draw a route path on the map.
   * @param {Array} path - Array of zone IDs representing the route
   * @param {boolean} accessible - Whether this is an accessible route
   */
  drawRoute(path, accessible = false) {
    this.clearRoute();
    
    if (!path || path.length < 2) return;

    const routeGroup = this.svg.querySelector('#route-overlay');
    
    // Build SVG path from zone centers
    const points = path.map(zoneId => {
      const zone = zones.find(z => z.id === zoneId);
      return zone ? `${zone.x},${zone.y}` : null;
    }).filter(Boolean);

    if (points.length < 2) return;

    const pathDef = `M ${points.join(' L ')}`;
    
    const routePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    routePath.setAttribute('d', pathDef);
    routePath.classList.add('route-path');
    if (accessible) routePath.classList.add('route-path--accessible');
    
    // Calculate path length for animation
    routeGroup.appendChild(routePath);
    const pathLength = routePath.getTotalLength();
    routePath.style.strokeDasharray = pathLength;
    routePath.style.strokeDashoffset = pathLength;
    routePath.style.animation = `drawPath 1.5s ease forwards`;
    
    // Add start/end markers
    this._addMarker(routeGroup, zones.find(z => z.id === path[0]), 'start');
    this._addMarker(routeGroup, zones.find(z => z.id === path[path.length - 1]), 'end');
  }

  /**
   * Clear any drawn route.
   */
  clearRoute() {
    const routeGroup = this.svg.querySelector('#route-overlay');
    if (routeGroup) {
      routeGroup.innerHTML = '';
    }
  }

  /**
   * Add a start/end marker on the map.
   */
  _addMarker(parent, zone, type) {
    if (!zone) return;
    
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', zone.x);
    circle.setAttribute('cy', zone.y);
    circle.setAttribute('r', type === 'start' ? '6' : '7');
    circle.setAttribute('fill', type === 'start' ? '#06B6D4' : '#8B5CF6');
    circle.setAttribute('stroke', '#0B1120');
    circle.setAttribute('stroke-width', '2');
    
    if (type === 'end') {
      circle.style.filter = 'drop-shadow(0 0 4px rgba(139, 92, 246, 0.6))';
    } else {
      circle.style.filter = 'drop-shadow(0 0 4px rgba(6, 182, 212, 0.6))';
    }
    
    parent.appendChild(circle);
  }

  /**
   * Zone click handler.
   */
  _onZoneClick(zone, event) {
    this.selectedZone = zone.id;
    if (this.onZoneClick) {
      this.onZoneClick(zone, event);
    }
  }

  /**
   * Zone hover — show popup.
   */
  _onZoneHover(zone, event) {
    if (!this.popup) return;
    
    const densityVal = this._densityCache.get(zone.id) || 0;
    
    this.popup.innerHTML = `
      <div class="zone-popup__name">
        ${this._getZoneIcon(zone.type)} ${zone.name}
        <span class="badge badge--${getDensityLevel(densityVal)}">${getDensityLabel(densityVal)}</span>
      </div>
      <div class="zone-popup__stats">
        <div class="zone-popup__stat">
          <span class="zone-popup__stat-label">Density</span>
          <span class="zone-popup__stat-value">${Math.round(densityVal * 100)}%</span>
        </div>
        <div class="zone-popup__stat">
          <span class="zone-popup__stat-label">Capacity</span>
          <span class="zone-popup__stat-value">${zone.capacity.toLocaleString()}</span>
        </div>
        <div class="zone-popup__stat">
          <span class="zone-popup__stat-label">Type</span>
          <span class="zone-popup__stat-value">${zone.type}</span>
        </div>
      </div>
    `;

    // Position popup near mouse
    const rect = this.svgContainer.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    this.popup.style.left = `${Math.min(x + 10, rect.width - 180)}px`;
    this.popup.style.top = `${Math.max(y - 80, 10)}px`;
    this.popup.classList.add('visible');
  }

  /**
   * Zone mouse leave — hide popup.
   */
  _onZoneLeave() {
    if (this.popup) {
      this.popup.classList.remove('visible');
    }
  }

  /**
   * Get current density for a zone from internal cache.
   * Replaces fragile DOM text parsing with reliable Map lookup.
   */
  _getCurrentDensityFromStyle(zoneId) {
    return this._densityCache.get(zoneId) || 0;
  }

  /**
   * Get icon emoji for zone type.
   */
  _getZoneIcon(type) {
    const icons = {
      gate: '🚪',
      concourse: '🏃',
      stand: '🏟️',
      food: '🍔',
      restroom: '🚻',
      merch: '🛍️',
      vip: '⭐',
      field: '⚽'
    };
    return icons[type] || '📍';
  }

  /**
   * Shorten zone name for SVG label.
   */
  _shortName(name) {
    return name.replace('Concourse', 'Conc.')
               .replace('Restrooms', 'WC')
               .replace('Food Court', 'Food')
               .replace('Merch Store', 'Merch')
               .replace('Entry Scan', 'Scan');
  }
}
