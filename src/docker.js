'use strict';

/**
 * Minimal read-only Docker Engine API client.
 * Returns one plain object per container, leaving out Lantern's own stack.
 */
async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) {
    const error = new Error(`Docker API answered ${res.status} for ${url}`);
    error.status = res.status;
    throw error;
  }
  return res.json();
}

async function listContainers(dockerApi, ignore = [], ownProject = 'lantern') {
  const list = await getJson(`${dockerApi}/containers/json?all=1`);

  const wanted = list.filter((c) => {
    const name = c.Names[0].replace(/^\//, '');
    return c.Labels?.['com.docker.compose.project'] !== ownProject && !ignore.includes(name);
  });

  const details = await Promise.all(
    wanted.map(async (c) => {
      try {
        const info = await getJson(`${dockerApi}/containers/${c.Id}/json`);
        return {
          id: info.Id,
          name: info.Name.replace(/^\//, ''),
          status: info.State.Status, // running, exited, restarting, paused...
          health: info.State.Health?.Status ?? null,
          exitCode: info.State.ExitCode,
          restartCount: info.RestartCount ?? 0,
        };
      } catch (error) {
        if (error.status === 404) return null; // removed between the two calls
        throw error;
      }
    }),
  );

  return details.filter(Boolean);
}

module.exports = { listContainers };
