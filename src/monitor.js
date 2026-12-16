'use strict';

/**
 * The decision logic: compares what Docker reports with what we saw before and
 * returns the events worth telling the owner about. No Discord or network code
 * lives here, which keeps it easy to test.
 *
 * Service states: up, starting, down, looping, unhealthy
 */
const LOOP_WINDOW_MS = 10 * 60 * 1000;
const BAD = new Set(['down', 'looping', 'unhealthy']);

function observe(container) {
  if (container.status === 'running') {
    if (container.health === 'unhealthy') return { state: 'unhealthy', detail: 'health check is failing' };
    if (container.health === 'starting') return { state: 'starting', detail: 'starting up' };
    return { state: 'up', detail: 'running' };
  }
  const exit = container.status === 'exited' ? ` (exit code ${container.exitCode})` : '';
  return { state: 'down', detail: `${container.status}${exit}` };
}

/**
 * A container that no longer exists is left out of the result, so removed ones
 * disappear from the board without a ping.
 *
 * @param {Object} services  saved state keyed by container name (not mutated)
 * @param {Array} containers current containers from Docker
 * @returns {{services: Object, events: Array}}
 */
function evaluate(services, containers, { now, downAfter, restartLimit, ignore = [] }) {
  const next = {};
  const events = [];

  for (const container of containers) {
    const { name } = container;
    if (ignore.includes(name)) continue;

    const before = services[name];
    let { state, detail } = observe(container);

    // Restart loop detection. A new container id means it was recreated, so
    // its restart counter starts again.
    const sameContainer = before && before.id === container.id;
    let restarts = (before?.restarts ?? []).filter((t) => now - t < LOOP_WINDOW_MS);
    if (sameContainer) {
      const added = Math.min(container.restartCount - before.restartCount, restartLimit);
      for (let i = 0; i < added; i++) restarts.push(now);
    }
    restarts = restarts.slice(-restartLimit);
    if (restarts.length >= restartLimit) {
      state = 'looping';
      detail = 'keeps restarting';
    }

    const failures = state === 'down' ? (before?.failures ?? 0) + 1 : 0;

    // `alerted` remembers the last problem we reported, so each one pings once.
    let alerted = before?.alerted ?? null;
    let shown = state;

    if (!before) {
      // First sighting: record it quietly, so old stopped containers don't ping.
      if (BAD.has(state)) alerted = state;
    } else if (state === 'down' && failures < downAfter && !BAD.has(before.state)) {
      shown = before.state; // not confirmed yet
    } else if (BAD.has(state)) {
      if (alerted !== state) {
        events.push({ type: state, name, detail, at: now });
        alerted = state;
      }
    } else if (state === 'up' && alerted) {
      events.push({ type: 'recovered', name, detail, at: now });
      alerted = null;
    }

    next[name] = {
      id: container.id,
      state: shown,
      detail: shown === state ? detail : before.detail,
      since: before && before.state === shown ? before.since : now,
      restartCount: container.restartCount,
      restarts,
      failures,
      alerted,
    };
  }

  return { services: next, events };
}

module.exports = { evaluate, BAD };
