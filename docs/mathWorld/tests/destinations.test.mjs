import test from 'node:test';
import assert from 'node:assert/strict';
import { DESTINATIONS, destinationFor } from '../js/destinations.js';
import { SANTA_CRUZ_LOCATIONS } from '../js/santaCruz/locations.js';
import { REGIONAL_LOCATIONS } from '../js/regionalLocations.js';

test('every advertised playable location has a valid destination and spawn', () => {
    const locations = { ...SANTA_CRUZ_LOCATIONS, ...REGIONAL_LOCATIONS };
    for (const [id, location] of Object.entries(locations)) {
        if (!location.hasContent) continue;
        assert(Object.hasOwn(DESTINATIONS, id), `${id} is advertised but has no destination`);
        const entry = destinationFor(id);
        assert.equal(entry.location, location);
        assert(Number.isFinite(entry.spawn.x), `${id} has an invalid spawn x`);
        assert(Number.isFinite(entry.spawn.z), `${id} has an invalid spawn z`);
        assert(entry.spawn.yaw === undefined || Number.isFinite(entry.spawn.yaw), `${id} has an invalid yaw`);
        assert(typeof entry.region === 'string' && entry.region.length > 0);
        assert(entry.Content === null || typeof entry.Content === 'function');
    }
    for (const id of Object.keys(DESTINATIONS)) assert.doesNotThrow(() => destinationFor(id));
});

test('unavailable and unknown places cannot be loaded', () => {
    assert.throws(() => destinationFor('cabo'), /unavailable or invalid/);
    assert.throws(() => destinationFor('not-a-place'), /unavailable or invalid/);
});
