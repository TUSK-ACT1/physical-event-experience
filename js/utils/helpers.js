/* ============================================
   VenueFlow — Helpers & Utilities
   Formatters, math, DOM utilities
   ============================================ */

/**
 * Format seconds to human-readable time.
 * @param {number} seconds
 * @returns {string} e.g., "2 min 30s", "< 1 min"
 */
export function formatTime(seconds) {
  if (typeof seconds !== 'number' || !isFinite(seconds) || seconds < 0) return '-- min';
  if (seconds < 60) return '< 1 min';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return `${hrs}h ${remainMins}m`;
  }
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs}s`;
}

/**
 * Format a density value to percentage string.
 */
export function formatDensity(density) {
  if (typeof density !== 'number' || !isFinite(density)) return '--%';
  return `${Math.round(clamp(density, 0, 1) * 100)}%`;
}

/**
 * Get relative time string (e.g., "2 min ago", "just now").
 */
export function timeAgo(timestamp) {
  if (typeof timestamp !== 'number' || !isFinite(timestamp)) return '';
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 0) return 'just now'; // future timestamp guard
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

/**
 * Clamp a value between min and max.
 */
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Linear interpolation between two values.
 */
export function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Create a DOM element with attributes and children.
 * @param {string} tag - HTML tag name
 * @param {Object} attrs - Attributes/properties
 * @param {...(string|Element)} children - Child elements or text
 * @returns {Element}
 */
export function createElement(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  
  Object.entries(attrs).forEach(([key, value]) => {
    if (key === 'className') {
      el.className = value;
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(el.style, value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'dataset') {
      Object.entries(value).forEach(([k, v]) => el.dataset[k] = v);
    } else if (key === 'innerHTML') {
      el.innerHTML = value;
    } else {
      el.setAttribute(key, value);
    }
  });
  
  children.forEach(child => {
    if (child == null) return; // safely skip null/undefined children
    if (typeof child === 'string') {
      el.appendChild(document.createTextNode(child));
    } else if (child instanceof Element) {
      el.appendChild(child);
    }
  });
  
  return el;
}

/**
 * Shorthand for getElementById.
 */
export function $(id) {
  return document.getElementById(id);
}

/**
 * Shorthand for querySelector.
 */
export function $q(selector, parent = document) {
  return parent.querySelector(selector);
}

/**
 * Shorthand for querySelectorAll (returns array).
 */
export function $qa(selector, parent = document) {
  return [...parent.querySelectorAll(selector)];
}

/**
 * Debounce function calls.
 */
export function debounce(fn, ms = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(null, args), ms);
  };
}

/**
 * Generate a simple unique ID.
 */
export function uid() {
  return Math.random().toString(36).substring(2, 9);
}

/**
 * Get zone type icon (matches heatmap engine).
 */
export function getZoneIcon(type) {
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
 * Get facility type icon.
 */
export function getFacilityIcon(type) {
  const icons = {
    food: '🍔',
    restroom: '🚻',
    gate: '🎫',
    merch: '🛍️'
  };
  return icons[type] || '📍';
}

/**
 * Get trend arrow symbol.
 */
export function getTrendArrow(trend) {
  if (trend === 'up') return '↑';
  if (trend === 'down') return '↓';
  return '→';
}

/**
 * Get density level badge class suffix.
 */
export function getDensityBadgeClass(density) {
  if (density < 0.3) return 'low';
  if (density < 0.55) return 'moderate';
  if (density < 0.75) return 'high';
  return 'critical';
}

/**
 * Sanitize a string for safe insertion into HTML contexts.
 * Prevents XSS by escaping dangerous characters.
 * @param {string} str - Untrusted string
 * @returns {string} Escaped string safe for innerHTML
 */
export function sanitizeHtml(str) {
  if (typeof str !== 'string') return '';
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return str.replace(/[&<>"']/g, ch => map[ch]);
}
