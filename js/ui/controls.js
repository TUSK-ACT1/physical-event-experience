/* ============================================
   VenueFlow — Controls
   Peak mode, accessibility toggles, quick actions
   ============================================ */

import { $ } from '../utils/helpers.js';

/**
 * ControlsManager — manages toggle switches and quick action buttons.
 */
export class ControlsManager {
  constructor() {
    this.peakMode = false;
    this.accessibilityMode = false;
    
    // Callbacks
    this.onPeakModeChange = null;
    this.onAccessibilityChange = null;
    this.onQuickAction = null;
  }

  /**
   * Initialize control event listeners.
   */
  init() {
    // Peak mode toggle
    this._bindToggle('peak-mode-toggle', (checked) => {
      this.peakMode = checked;
      this._updatePeakModeUI();
      if (this.onPeakModeChange) this.onPeakModeChange(this.peakMode);
    });

    // Accessibility mode toggle
    this._bindToggle('accessibility-toggle', (checked) => {
      this.accessibilityMode = checked;
      this._updateAccessibilityUI();
      if (this.onAccessibilityChange) this.onAccessibilityChange(this.accessibilityMode);
    });

    // Quick action buttons — event delegation on parent container
    // (more efficient than binding N individual click handlers)
    const quickActionsContainer = document.querySelector('.quick-actions');
    if (quickActionsContainer) {
      quickActionsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-quick-action]');
        if (btn && this.onQuickAction) {
          this.onQuickAction(btn.dataset.quickAction);
        }
      });
    }

    // Route, planner buttons — bind individually with null guard
    this._bindButton('route-find-btn', () => this.onQuickAction?.('find-route'));
    this._bindButton('planner-add-btn', () => this.onQuickAction?.('planner-add'));
    this._bindButton('planner-optimize-btn', () => this.onQuickAction?.('planner-optimize'));
    this._bindButton('planner-clear-btn', () => this.onQuickAction?.('planner-clear'));
  }

  /**
   * Safely bind a checkbox toggle by ID.
   * @param {string} id - Element ID
   * @param {function} handler - Called with (checked: boolean)
   */
  _bindToggle(id, handler) {
    const el = $(id);
    if (el) el.addEventListener('change', (e) => handler(e.target.checked));
  }

  /**
   * Safely bind a button click by ID.
   * @param {string} id - Element ID
   * @param {function} handler - Click handler
   */
  _bindButton(id, handler) {
    const el = $(id);
    if (el) el.addEventListener('click', handler);
  }

  /**
   * Update peak mode visual indicators.
   */
  _updatePeakModeUI() {
    const indicator = $('peak-mode-indicator');
    if (indicator) {
      indicator.textContent = this.peakMode ? '🔥 PEAK' : '';
      indicator.style.display = this.peakMode ? 'inline-flex' : 'none';
    }
  }

  /**
   * Update accessibility mode visual indicators.
   */
  _updateAccessibilityUI() {
    const indicator = $('accessibility-indicator');
    if (indicator) {
      indicator.textContent = this.accessibilityMode ? '♿' : '';
      indicator.style.display = this.accessibilityMode ? 'inline-flex' : 'none';
    }
  }

  /**
   * Get current control states.
   */
  getState() {
    return {
      peakMode: this.peakMode,
      accessibilityMode: this.accessibilityMode
    };
  }
}
