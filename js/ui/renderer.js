/* ============================================
   VenueFlow — UI Renderer
   DOM rendering helpers for dynamic content
   ============================================ */

import { createElement, formatTime, formatDensity, timeAgo, getZoneIcon, getFacilityIcon, getTrendArrow, getDensityBadgeClass, sanitizeHtml } from '../utils/helpers.js';

/**
 * Render the queue panel with facility wait times.
 * @param {Element} container - DOM element to render into
 * @param {Array} predictions - Array of wait time predictions
 */
export function renderQueuePanel(container, predictions) {
  container.innerHTML = '';

  if (predictions.length === 0) {
    container.innerHTML = `
      <div class="empty-state" role="status">
        <div class="empty-state__title">No queue data available</div>
        <div class="empty-state__description">Queue predictions will appear once the simulation starts.</div>
      </div>`;
    return;
  }

  // Group by facility type
  const grouped = {};
  predictions.forEach(p => {
    if (!grouped[p.facilityType]) grouped[p.facilityType] = [];
    grouped[p.facilityType].push(p);
  });

  const typeLabels = {
    food: '🍔 Food & Drinks',
    restroom: '🚻 Restrooms',
    gate: '🎫 Entry Gates',
    merch: '🛍️ Merchandise'
  };

  Object.entries(grouped).forEach(([type, items]) => {
    const section = createElement('div', { className: 'queue-section' });
    
    const header = createElement('div', { 
      className: 'section-header',
      style: { marginTop: 'var(--space-4)', marginBottom: 'var(--space-2)' }
    },
      createElement('span', { className: 'section-header__title', style: { fontSize: 'var(--text-sm)' } }, typeLabels[type] || type)
    );
    section.appendChild(header);

    const card = createElement('div', { className: 'card' });
    
    items.sort((a, b) => a.waitMinutes - b.waitMinutes).forEach(p => {
      const item = createElement('div', { className: 'queue-item' });
      
      // Icon
      const iconEl = createElement('div', { className: `queue-item__icon queue-item__icon--${type}` });
      iconEl.innerHTML = getFacilityIcon(type);
      iconEl.style.fontSize = '18px';
      item.appendChild(iconEl);

      // Info
      const info = createElement('div', { className: 'queue-item__info' },
        createElement('div', { className: 'queue-item__name' }, p.facilityName),
        createElement('div', { className: 'queue-item__zone' }, 
          `${p.queueLength} in queue · ${getTrendArrow(p.trend)} ${p.trend}`)
      );
      item.appendChild(info);

      // Wait time + confidence
      const wait = createElement('div', { className: 'queue-item__wait' });
      const timeEl = createElement('div', { 
        className: 'queue-item__time',
        style: { color: `var(--density-${getDensityBadgeClass(p.waitMinutes / 20)})` }
      }, p.waitDisplay);
      wait.appendChild(timeEl);

      // Confidence bar
      const confBar = createElement('div', { className: 'confidence-meter' });
      const bar = createElement('div', { className: 'confidence-meter__bar' });
      const fill = createElement('div', { 
        className: `confidence-meter__fill ${p.confidence > 70 ? 'confidence-meter__fill--high' : 'confidence-meter__fill--low'}`,
        style: { width: `${p.confidence}%` }
      });
      bar.appendChild(fill);
      confBar.appendChild(bar);
      wait.appendChild(confBar);

      item.appendChild(wait);
      card.appendChild(item);
    });

    section.appendChild(card);
    container.appendChild(section);
  });
}

/**
 * Render the alerts panel.
 * @param {Element} container - DOM element to render into
 * @param {Array} alerts - Array of alert objects
 * @param {Function} onDismiss - Callback when alert dismissed
 */
export function renderAlertsPanel(container, alerts, onDismiss) {
  container.innerHTML = '';

  if (alerts.length === 0) {
    container.innerHTML = `
      <div class="empty-state" role="status">
        <div class="empty-state__icon">✅</div>
        <div class="empty-state__title">All Clear</div>
        <div class="empty-state__description">No active alerts. The venue is operating smoothly.</div>
      </div>`;
    return;
  }

  alerts.forEach(alert => {
    const banner = createElement('div', { 
      className: `alert-banner alert-banner--${alert.level}`,
      style: { marginBottom: 'var(--space-3)' }
    });

    // Icon
    const iconMap = {
      critical: '🔴',
      warning: '🟡',
      info: '🔵',
      success: '🟢'
    };
    const iconEl = createElement('div', { className: 'alert-banner__icon' });
    iconEl.textContent = iconMap[alert.level] || '📢';
    banner.appendChild(iconEl);

    // Content
    // Use textContent via createElement to avoid HTML injection from zone names
    const content = createElement('div', { className: 'alert-banner__content' },
      createElement('div', { className: 'alert-banner__title' }, alert.title),
      createElement('div', { className: 'alert-banner__message' }, alert.message)
    );

    if (alert.recommendation) {
      const rec = createElement('div', { 
        className: 'alert-banner__message',
        style: { marginTop: 'var(--space-1)', fontStyle: 'italic', color: 'var(--accent-primary)' }
      }, `💡 ${alert.recommendation}`);
      content.appendChild(rec);
    }

    const time = createElement('div', { className: 'alert-banner__time' }, timeAgo(alert.createdAt));
    content.appendChild(time);
    banner.appendChild(content);

    // Dismiss button
    const dismiss = createElement('button', {
      className: 'alert-banner__dismiss',
      onClick: () => {
        banner.style.animation = 'fadeIn 200ms ease reverse forwards';
        setTimeout(() => {
          banner.remove();
          if (onDismiss) onDismiss(alert.id);
        }, 200);
      }
    });
    dismiss.textContent = '✕';
    dismiss.setAttribute('aria-label', `Dismiss alert: ${alert.title}`);
    banner.appendChild(dismiss);

    container.appendChild(banner);
  });
}

/**
 * Render route results.
 * @param {Element} container - DOM element
 * @param {Object} route - Route result from routing engine
 */
export function renderRouteResult(container, route) {
  const resultDiv = container.querySelector('.route-result') || createElement('div', { className: 'route-result' });
  resultDiv.innerHTML = '';

  if (!route || route.path.length === 0) {
    resultDiv.innerHTML = `
      <div class="alert-banner alert-banner--warning" style="margin-top: var(--space-4)">
        <div class="alert-banner__icon">⚠️</div>
        <div class="alert-banner__content">
          <div class="alert-banner__title">No Route Found</div>
          <div class="alert-banner__message">Try a different destination or disable accessibility mode.</div>
        </div>
      </div>`;
    if (!resultDiv.parentElement) container.appendChild(resultDiv);
    return;
  }

  // Summary card
  const summary = createElement('div', { className: 'card', style: { marginTop: 'var(--space-4)', marginBottom: 'var(--space-4)' } });
  const safeTime = sanitizeHtml(formatTime(route.totalTime));
  const safeCount = sanitizeHtml(String(route.path.length));
  summary.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-3)">
      <div>
        <div style="font-size: var(--text-sm); color: var(--text-tertiary)">Estimated Travel Time</div>
        <div style="font-size: var(--text-2xl); font-weight: var(--font-bold); color: var(--accent-primary)">${safeTime}</div>
      </div>
      <div style="text-align: right">
        <div style="font-size: var(--text-sm); color: var(--text-tertiary)">Zones</div>
        <div style="font-size: var(--text-xl); font-weight: var(--font-semibold)">${safeCount}</div>
      </div>
    </div>`;

  // Warnings
  if (route.warnings.length > 0) {
    const warnDiv = createElement('div', { style: { marginTop: 'var(--space-2)' } });
    route.warnings.forEach(w => {
      const wEl = createElement('div', { 
        style: { fontSize: 'var(--text-xs)', color: 'var(--density-moderate)', marginTop: 'var(--space-1)' }
      }, w);
      warnDiv.appendChild(wEl);
    });
    summary.appendChild(warnDiv);
  }

  resultDiv.appendChild(summary);

  // Step-by-step directions
  const stepsContainer = createElement('div', { className: 'route-steps' });
  
  route.steps.forEach((step, i) => {
    const stepEl = createElement('div', { className: 'route-step' });
    
    // Connector (dot + line)
    const connector = createElement('div', { className: 'route-step__connector' });
    const dotClass = step.isStart ? 'route-step__dot' : 
                     step.isEnd ? 'route-step__dot route-step__dot--end' :
                     step.densityLevel === 'high' || step.densityLevel === 'critical' ? 
                     'route-step__dot route-step__dot--warning' : 'route-step__dot';
    connector.appendChild(createElement('div', { className: dotClass }));
    if (!step.isEnd) {
      connector.appendChild(createElement('div', { className: 'route-step__line' }));
    }
    stepEl.appendChild(connector);

    // Step info
    const info = createElement('div', { className: 'route-step__info' },
      createElement('div', { className: 'route-step__name' }, 
        `${getZoneIcon(step.zoneType)} ${step.zoneName}`),
      createElement('div', { className: 'route-step__detail' },
        step.isStart ? 'Start here' :
        step.isEnd ? `Destination · ${formatTime(step.travelTime)}` :
        `${formatTime(step.travelTime)} · ${formatDensity(step.density)} density${step.hasStairs ? ' · 🪜 Stairs' : ''}`)
    );
    stepEl.appendChild(info);

    // Density badge
    if (!step.isStart) {
      const badge = createElement('span', {
        className: `badge badge--${step.densityLevel}`,
        style: { marginLeft: 'auto', alignSelf: 'flex-start', marginTop: 'var(--space-1)' }
      }, step.densityLevel);
      stepEl.appendChild(badge);
    }

    stepsContainer.appendChild(stepEl);
  });

  resultDiv.appendChild(stepsContainer);

  if (!resultDiv.parentElement) container.appendChild(resultDiv);
}

/**
 * Render planner results.
 * @param {Element} container - DOM element
 * @param {Object} plan - Planner optimization result
 */
export function renderPlannerResult(container, plan) {
  const resultDiv = container.querySelector('.planner-result') || createElement('div', { className: 'planner-result' });
  resultDiv.innerHTML = '';

  if (!plan || plan.orderedStops.length === 0) {
    resultDiv.innerHTML = `
      <div class="empty-state" role="status" style="padding: var(--space-6)">
        <div class="empty-state__title">Add destinations to plan your route</div>
        <div class="empty-state__description">Select places from the dropdown above and click "Optimize" to find the best order.</div>
      </div>`;
    if (!resultDiv.parentElement) container.appendChild(resultDiv);
    return;
  }

  // Savings banner
  if (plan.savings > 0) {
    const savingsBanner = createElement('div', {
      className: 'alert-banner alert-banner--success',
      style: { marginBottom: 'var(--space-3)' }
    });
    savingsBanner.innerHTML = `
      <div class="alert-banner__icon">🟢</div>
      <div class="alert-banner__content">
        <div class="alert-banner__title">Optimized! Saving ${formatTime(plan.savings)}</div>
        <div class="alert-banner__message">${plan.savingsPercent}% more efficient than your original order.</div>
      </div>`;
    resultDiv.appendChild(savingsBanner);
  }

  // Total time
  const totalCard = createElement('div', { className: 'card', style: { marginBottom: 'var(--space-3)' } });
  const safePlanTime = sanitizeHtml(formatTime(plan.totalTime));
  const safeStopCount = sanitizeHtml(String(plan.orderedStops.length));
  totalCard.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center">
      <div>
        <div style="font-size: var(--text-xs); color: var(--text-tertiary); text-transform: uppercase; letter-spacing: 0.05em">Total Estimated Time</div>
        <div style="font-size: var(--text-xl); font-weight: var(--font-bold); color: var(--accent-primary)">${safePlanTime}</div>
      </div>
      <div style="font-size: var(--text-sm); color: var(--text-tertiary)">${safeStopCount} stops</div>
    </div>`;
  resultDiv.appendChild(totalCard);

  // Ordered stops
  plan.orderedStops.forEach((stop, i) => {
    const item = createElement('div', { 
      className: 'planner-item',
      style: { marginBottom: 'var(--space-2)' }
    });
    item.innerHTML = `
      <div class="planner-item__number">${i + 1}</div>
      <div class="planner-item__info">
        <div class="planner-item__name">${getZoneIcon(stop.zoneType)} ${stop.zoneName}</div>
        <div class="planner-item__detail">
          🚶 ${formatTime(stop.travelTime)} travel · ⏱️ ${stop.waitTime} min wait
        </div>
      </div>`;
    resultDiv.appendChild(item);
  });

  if (!resultDiv.parentElement) container.appendChild(resultDiv);
}

/**
 * Populate a <select> element with zone options.
 * @param {Element} selectEl - The select element
 * @param {Array} zoneList - Zones to include
 * @param {string} placeholder - Default option text
 */
export function populateZoneSelect(selectEl, zoneList, placeholder = 'Select zone...') {
  selectEl.innerHTML = `<option value="">${placeholder}</option>`;
  
  // Group by type
  const grouped = {};
  zoneList.forEach(z => {
    if (!grouped[z.type]) grouped[z.type] = [];
    grouped[z.type].push(z);
  });

  Object.entries(grouped).forEach(([type, zones]) => {
    const group = document.createElement('optgroup');
    group.label = type.charAt(0).toUpperCase() + type.slice(1) + 's';
    zones.forEach(z => {
      const opt = document.createElement('option');
      opt.value = z.id;
      opt.textContent = `${getZoneIcon(z.type)} ${z.name}`;
      group.appendChild(opt);
    });
    selectEl.appendChild(group);
  });
}
