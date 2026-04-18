/* ============================================
   VenueFlow — Navigation Controller
   Tab-based SPA panel switching
   ============================================ */

import { $ } from '../utils/helpers.js';

/**
 * NavigationController — manages bottom tab navigation
 * and panel visibility in the single-page app.
 */
export class NavigationController {
  constructor() {
    this.currentTab = 'map';
    this.tabs = ['map', 'route', 'queues', 'alerts', 'chat'];
    this.onTabChange = null;
    this._alertBadgeCount = 0;
  }

  /**
   * Initialize navigation event listeners.
   */
  init() {
    // Bind tab clicks
    this.tabs.forEach(tabId => {
      const navItem = $(`nav-${tabId}`);
      if (navItem) {
        navItem.addEventListener('click', (e) => {
          e.preventDefault();
          this.switchTo(tabId);
        });
      }
    });

    // Keyboard navigation: Arrow keys cycle between tabs
    const nav = document.querySelector('.bottom-nav');
    if (nav) {
      nav.addEventListener('keydown', (e) => {
        const currentIdx = this.tabs.indexOf(this.currentTab);
        let nextIdx = -1;

        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          nextIdx = (currentIdx + 1) % this.tabs.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          nextIdx = (currentIdx - 1 + this.tabs.length) % this.tabs.length;
        }

        if (nextIdx >= 0) {
          this.switchTo(this.tabs[nextIdx]);
          // Move focus to the newly active tab button
          const nextBtn = $(`nav-${this.tabs[nextIdx]}`);
          if (nextBtn) nextBtn.focus();
        }
      });
    }

    // Show initial tab
    this.switchTo(this.currentTab);
  }

  /**
   * Switch to a specific tab panel.
   * @param {string} tabId - Tab identifier
   */
  switchTo(tabId) {
    if (!this.tabs.includes(tabId)) return;

    // Update nav items
    this.tabs.forEach(id => {
      const navItem = $(`nav-${id}`);
      const panel = $(`panel-${id}`);
      const isActive = id === tabId;
      
      if (navItem) {
        navItem.classList.toggle('active', isActive);
        // Accessibility: mark active tab with aria-selected
        navItem.setAttribute('aria-selected', isActive ? 'true' : 'false');
        navItem.setAttribute('tabindex', isActive ? '0' : '-1');
      }
      if (panel) {
        panel.classList.toggle('active', isActive);
        // Accessibility: associate panel with tab role
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-hidden', isActive ? 'false' : 'true');
      }
    });

    this.currentTab = tabId;

    if (this.onTabChange) {
      this.onTabChange(tabId);
    }
  }

  /**
   * Update the alert badge count on the Alerts tab.
   * @param {number} count - Number of active alerts
   */
  updateAlertBadge(count) {
    this._alertBadgeCount = count;
    const badge = $('alert-badge');
    
    if (badge) {
      if (count > 0) {
        badge.textContent = count > 9 ? '9+' : count;
        badge.style.display = 'flex';
      } else {
        badge.style.display = 'none';
      }
    }
  }

  /**
   * Get current active tab.
   */
  getCurrentTab() {
    return this.currentTab;
  }
}
