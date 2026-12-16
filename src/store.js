'use strict';

const fs = require('node:fs');
const path = require('node:path');

/** Saves state as JSON so restarts don't lose history or unsent alerts. */
function createStore(dataDir) {
  const file = path.join(dataDir, 'state.json');
  fs.mkdirSync(dataDir, { recursive: true });

  return {
    load() {
      const empty = { services: {}, pending: [], boardMessageId: null, dockerDown: false };
      try {
        return { ...empty, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
      } catch (error) {
        if (error.code !== 'ENOENT') console.warn('Could not read saved state, starting fresh:', error.message);
        return empty;
      }
    },
    save(state) {
      // Write then rename, so a power cut can't leave a half-written file.
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(state, null, 2));
      fs.renameSync(`${file}.tmp`, file);
    },
  };
}

module.exports = { createStore };
