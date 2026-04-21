/**
 * Binary Search Surveillance Timeline Simulator
 * 
 * Models a 12-hour (720-minute) surveillance window from 08:00 to 20:00.
 * The user performs a binary search by checking the midpoint frame and
 * declaring whether the room is intact or already robbed, halving the
 * remaining search window each step.
 */

(function () {
  'use strict';

  // ── Constants ──────────────────────────────────────────────
  const START_HOUR = 8;    // 08:00
  const END_HOUR   = 20;   // 20:00
  const TOTAL_MINUTES = (END_HOUR - START_HOUR) * 60; // 720

  // ── State ──────────────────────────────────────────────────
  let state = createInitialState();

  function createInitialState() {
    return {
      low: 0,                    // minutes from START_HOUR
      high: TOTAL_MINUTES,       // minutes from START_HOUR
      step: 0,
      midpoint: null,            // current midpoint in minutes
      phase: 'idle',             // 'idle' | 'awaiting-verdict' | 'done'
      history: [],               // { step, midpoint, verdict, newLow, newHigh }
      eliminatedSegments: [],    // { start, end } in fraction 0..1
    };
  }

  // ── DOM References ─────────────────────────────────────────
  const $stepCount      = document.getElementById('step-count');
  const $remainingMin   = document.getElementById('remaining-minutes');
  const $windowRange    = document.getElementById('window-range');
  const $timelineTrack  = document.getElementById('timeline-track');
  const $midpointMarker = document.getElementById('midpoint-marker');
  const $midpointLabel  = document.getElementById('midpoint-label');
  const $promptText     = document.getElementById('prompt-text');
  const $btnCheck       = document.getElementById('btn-check');
  const $btnIntact      = document.getElementById('btn-intact');
  const $btnRobbed      = document.getElementById('btn-robbed');
  const $resetBtn       = document.getElementById('reset-btn');
  const $historyEntries = document.getElementById('history-entries');
  const $timelineTicks  = document.getElementById('timeline-ticks');
  const $labelStart     = document.getElementById('label-start');
  const $labelEnd       = document.getElementById('label-end');

  // ── Initialization ─────────────────────────────────────────
  generateTicks();
  render();
  bindEvents();

  // ── Event Binding ──────────────────────────────────────────
  function bindEvents() {
    $btnCheck.addEventListener('click', handleCheckMidpoint);
    $btnIntact.addEventListener('click', () => handleVerdict('intact'));
    $btnRobbed.addEventListener('click', () => handleVerdict('robbed'));
    $resetBtn.addEventListener('click', handleReset);
  }

  // ── Handlers ───────────────────────────────────────────────
  function handleCheckMidpoint() {
    if (state.phase !== 'idle') return;

    state.midpoint = Math.floor((state.low + state.high) / 2);
    state.phase = 'awaiting-verdict';
    render();
  }

  function handleVerdict(verdict) {
    if (state.phase !== 'awaiting-verdict') return;

    state.step++;
    const prevLow = state.low;
    const prevHigh = state.high;

    if (verdict === 'intact') {
      // Room intact at midpoint → robbery happened AFTER midpoint
      state.eliminatedSegments.push({
        start: state.low / TOTAL_MINUTES,
        end: state.midpoint / TOTAL_MINUTES,
      });
      state.low = state.midpoint;
    } else {
      // Already robbed at midpoint → robbery happened BEFORE midpoint
      state.eliminatedSegments.push({
        start: state.midpoint / TOTAL_MINUTES,
        end: state.high / TOTAL_MINUTES,
      });
      state.high = state.midpoint;
    }

    state.history.push({
      step: state.step,
      midpoint: state.midpoint,
      verdict,
      rangeBefore: `${minutesToTime(prevLow)} – ${minutesToTime(prevHigh)}`,
      rangeAfter: `${minutesToTime(state.low)} – ${minutesToTime(state.high)}`,
    });

    // Check if converged (≤ 1 minute remaining)
    if (state.high - state.low <= 1) {
      state.foundTime = state.midpoint;
      state.phase = 'done';
    } else {
      state.midpoint = null;
      state.phase = 'idle';
    }

    render();
  }

  function handleReset() {
    state = createInitialState();
    render();
  }

  // ── Render ─────────────────────────────────────────────────
  function render() {
    renderStatus();
    renderTimeline();
    renderMidpoint();
    renderPrompt();
    renderButtons();
    renderHistory();
  }

  function renderStatus() {
    $stepCount.textContent = state.step;
    const remaining = state.high - state.low;
    $remainingMin.textContent = `${remaining} min`;
    $windowRange.textContent = `${minutesToTime(state.low)} – ${minutesToTime(state.high)}`;
  }

  function renderTimeline() {
    // Clear previous segments
    $timelineTrack.querySelectorAll('.eliminated-segment, .active-window').forEach(el => el.remove());

    // Render eliminated segments
    state.eliminatedSegments.forEach((seg, i) => {
      const el = document.createElement('div');
      el.className = 'eliminated-segment';
      el.style.left = `${seg.start * 100}%`;
      el.style.width = `${(seg.end - seg.start) * 100}%`;
      $timelineTrack.appendChild(el);
    });

    // Render active window
    const activeFracStart = state.low / TOTAL_MINUTES;
    const activeFracEnd   = state.high / TOTAL_MINUTES;
    const activeEl = document.createElement('div');
    activeEl.className = 'active-window';
    activeEl.style.left = `${activeFracStart * 100}%`;
    activeEl.style.width = `${(activeFracEnd - activeFracStart) * 100}%`;
    $timelineTrack.appendChild(activeEl);
  }

  function renderMidpoint() {
    if (state.midpoint !== null && state.phase === 'awaiting-verdict') {
      const frac = state.midpoint / TOTAL_MINUTES;
      $midpointMarker.style.left = `${frac * 100}%`;
      $midpointMarker.classList.remove('hidden');
      $midpointLabel.textContent = minutesToTime(state.midpoint);
    } else {
      $midpointMarker.classList.add('hidden');
    }
  }

  function renderPrompt() {
    if (state.phase === 'done') {
      const foundTime = minutesToTime(state.foundTime);
      $promptText.innerHTML = `Robber found at <strong class="mono">${foundTime}</strong> in <strong>${state.step}</strong> step${state.step !== 1 ? 's' : ''}.`;
    } else if (state.phase === 'awaiting-verdict') {
      const midTime = minutesToTime(state.midpoint);
      $promptText.innerHTML = `Checking footage at <strong class="mono">${midTime}</strong>. Is the room intact, or has it already been robbed?`;
    } else {
      if (state.step === 0) {
        $promptText.innerHTML = 'Click <strong>Check Midpoint</strong> to begin the search.';
      } else {
        $promptText.innerHTML = `Window narrowed to <strong class="mono">${minutesToTime(state.low)} – ${minutesToTime(state.high)}</strong>. Check the next midpoint.`;
      }
    }
  }

  function renderButtons() {
    $btnCheck.disabled  = state.phase !== 'idle';
    $btnIntact.disabled = state.phase !== 'awaiting-verdict';
    $btnRobbed.disabled = state.phase !== 'awaiting-verdict';

    if (state.phase === 'done') {
      $btnCheck.disabled = true;
    }
  }

  function renderHistory() {
    if (state.history.length === 0) {
      $historyEntries.innerHTML = '<p class="history-empty">No steps recorded yet.</p>';
      return;
    }

    $historyEntries.innerHTML = '';

    // Show completion banner if done
    if (state.phase === 'done') {
      const foundTime = minutesToTime(state.foundTime);
      const banner = document.createElement('div');
      banner.className = 'completion-banner';
      banner.innerHTML = `
        <h3>Robber Found at <span class="mono">${foundTime}</span></h3>
        <p>Narrowed a <span class="mono">720-minute</span> window to <span class="mono">≤ 1 minute</span> in <strong>${state.step}</strong> step${state.step !== 1 ? 's' : ''}.</p>
      `;
      $historyEntries.appendChild(banner);
    }

    state.history.forEach(entry => {
      const el = document.createElement('div');
      el.className = 'history-entry';

      el.innerHTML = `
        <span class="entry-step">${entry.step}.</span>
        <span class="entry-time">${minutesToTime(entry.midpoint)}</span>
        <span class="entry-verdict ${entry.verdict}">${entry.verdict === 'intact' ? 'Intact' : 'Robbed'}</span>
        <span class="entry-range">${entry.rangeBefore} → ${entry.rangeAfter}</span>
      `;
      $historyEntries.appendChild(el);
    });
  }

  // ── Tick Marks ─────────────────────────────────────────────
  function generateTicks() {
    $timelineTicks.innerHTML = '';
    // Generate ticks every hour from 08:00 to 20:00
    for (let h = START_HOUR; h <= END_HOUR; h++) {
      const tick = document.createElement('div');
      const isMajor = h % 2 === 0;
      tick.className = `tick${isMajor ? ' major' : ''}`;
      tick.innerHTML = `
        <div class="tick-line"></div>
        <span class="tick-label">${String(h).padStart(2, '0')}:00</span>
      `;
      $timelineTicks.appendChild(tick);
    }
  }

  // ── Utilities ──────────────────────────────────────────────
  function minutesToTime(minutes) {
    const totalMin = minutes + START_HOUR * 60;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

})();
