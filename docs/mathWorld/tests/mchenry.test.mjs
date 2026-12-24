import test from 'node:test';
import assert from 'node:assert/strict';
import { COURT, L4, R4130, R4167, ROUTE, WING, campus, monitor, officeSite, site } from '../js/cities/santaCruz/mchenry/plan.js';
import { ART } from '../js/cities/santaCruz/mchenry/art.js';
import { FRAMES } from '../js/cities/santaCruz/landmarks/mchenry.js';
import { places } from '../js/cities/santaCruz/places.js';
import { DESTINATIONS, destinationFor } from '../js/destinations.js';

test('McHenry and Lot 101 are arrivals in the real-data city, and the headset level is separate', () => {
    for (const id of ['mchenryLibrary', 'lot101']) assert.equal(DESTINATIONS[id].region, 'city:santaCruz');
    assert.equal(destinationFor('ucscCampus').region, 'santaCruz');
});

test('the walk starts at the lot and ends at the library doors', () => {
    const [lx, lz] = campus(150, 1), a = ROUTE[0], b = ROUTE.at(-1), [dx, dz] = site.at(20.5, 0);
    assert(Math.hypot(a[0] - lx, a[1] - lz) < 25); assert(Math.hypot(b[0] - dx, b[1] - dz) < 6);
    for (let i = 1; i < ROUTE.length; i++) assert(Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]) < 45);
});

test('places inside belong to one floor only', () => {
    const near = name => places.find(p => p.name === name), dead = near('Dead Central'), talk = near('4130 Seminar Room'), office = near('4167');
    assert.equal(dead.y, site.y); assert(Math.abs(talk.y - site.y - L4) < 1e-9);
    // A person on one floor is farther from the places of the other than those reach.
    assert(L4 - 1.7 > dead.tall && L4 + 1.7 > talk.tall);
    const uv = p => { const c = Math.cos(-.34193), s = Math.sin(-.34193), x = p.x + 2546.08, z = p.z + 2452.28; return [x * c - z * s, x * s + z * c]; };
    for (const [p, r] of [[talk, R4130], [office, R4167]]) { const [u, v] = uv(p); assert(u > r[0] && u < r[2] && v > r[1] && v < r[3], p.name); }
});

test('every picture frame has a picture with a title and a sentence', () => {
    assert.equal(FRAMES.length, ART.length);
    for (const [title, text, draw] of ART) { assert(title && text.endsWith('.')); assert.equal(typeof draw, 'function'); }
});

test('4167 opens to the long hall and looks across the atrium', () => {
    const library = (u, v) => site.to(...officeSite.at(u, v));
    const [doorX, doorZ] = library(6.01, 6.1);
    assert(Math.abs(doorX - R4167[0]) < 1e-6);
    assert(doorZ > WING[1] && doorZ < WING[3]);
    assert(library(6.01, 6.6)[0] < WING[2]);
    assert(doorZ > (COURT[0][1] + COURT[2][1]) / 2);
    assert(COURT[2][1] - R4167[3] < .5);
    assert(officeSite.at(6, 0)[0] > officeSite.at(6, 4)[0]);
    for (const u of [4.75, 8.45]) {
        const [x, z] = library(u, -1);
        assert(x > COURT[0][0] && x < COURT[1][0]);
        assert(z > COURT[0][1] && z < COURT[2][1]);
    }
    const [mx, mz] = library(monitor.u, monitor.v);
    assert(mx > R4167[0] && mx < R4167[2] && mz > R4167[1] && mz < R4167[3]);
});
