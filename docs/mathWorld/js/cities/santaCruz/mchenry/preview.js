// A self-contained first room. Santa Cruz terrain and its assets wait until the doorway.
import * as THREE from 'three';
import { Solids } from '../../../city/collision.js';
import { Batch, materials } from '../kit.js';
import { atrium } from './atrium.js';
import { L4, officeSite as site, site as library } from './plan.js';
import { buildOffice } from './office.js';

const floor = site.y + L4 + .02;

export function openOffice(game, location) {
    const root = new THREE.Group(), solids = new Solids(), rooms = [], extra = [];
    const M = materials();
    buildOffice({ rooms, extra, solids });
    root.add(rooms[0].mesh(M), ...extra, surroundings(M));
    game.scene.add(root);
    game.scene.background = new THREE.Color(0x73b6ee);
    game.currentLocationId = 'mchenryLibrary';
    game.currentLocation = location;
    game.currentRegion = 'city:santaCruz';
    game.locationGroup = root;
    game.locationContent = {
        world: { root },
        getTerrainHeight: () => floor,
        surfaceHeight: () => floor,
        move(x, z, nx, nz, feet) {
            return solids.push(nx, nz, .32, feet, feet + 1.8, x, z);
        },
        update(dt, time, eye) {
            if (!game.isRunning || game._travelInProgress) return;
            const [u, v] = site.to(eye.x, eye.z);
            if (v >= 6.05 || eye.y > floor + 3.85) enterLibrary(game, this, u);
        }
    };
}

async function enterLibrary(game, office, u) {
    const { player, camera } = game;
    const position = camera.position.clone();
    const monitor = office.monitor;
    game._travelInProgress = true;
    game.isRunning = false;
    player.disable();
    game.onTravelProgress = message => {
        document.getElementById('location-name').textContent = message + '…';
        game.locationIndicator.classList.add('visible');
    };
    game.onTravelProgress('Opening McHenry Library');
    // Keep the monitor texture alive when MathWorld disposes of the preview.
    game.scene.attach(monitor);
    try {
        await game.loadLocation('mchenryLibrary');
        player.setLocationGroup(game.locationGroup);
        const local = position.sub(game.locationGroup.position);
        player.setPositionOnGround(local.x, local.y, local.z, true);
        game.showLocation('McHenry Library · Mathematics');
    } catch (error) {
        console.error(error);
        const [x, z] = site.at(u, 5.45);
        player.setPositionOnGround(x, floor + player.eyeHeight, z, true);
        game.showLocation('Couldn’t load the library · Walk out to retry');
    } finally {
        game.locationContent.world.root.add(monitor);
        game.onTravelProgress = null;
        game._travelInProgress = false;
        game.isRunning = true;
        player.enable();
    }
}

// Only the galleries visible from the window and a short stretch of hall need geometry.
function surroundings(M) {
    const b = new Batch();
    site.frame([b], () => {
        b.box(6, L4 - .08, 7.4, 16, .1, 2.6, '#58676d')
         .box(6, L4, 8.66, 16, 4.2, .12, '#d4ccbb')
         .box(6, L4 + 4.16, 7.4, 16, .08, 2.6, '#e1dbcc');
        for (let u = 0; u < 13; u += 3) {
            b.box(u, L4 + .9, 8.54, 1.1, 1.3, .08, '#685440')
             .box(u, L4 + .97, 8.48, .96, 1.16, .05, '#397684')
             .box(u, L4 + 4.12, 7.4, 1.5, .04, .28, '#fff5de');
        }
    });
    library.frame([b], () => atrium(b, true));
    return b.mesh(M.lamp, { shadow: false });
}
