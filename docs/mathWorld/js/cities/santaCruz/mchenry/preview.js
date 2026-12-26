// Three stages: the office, a walkable fourth floor, and the surrounding city.
import * as THREE from 'three';
import { Solids } from '../../../city/collision.js';
import { Batch, Signs, materials } from '../kit.js';
import { atrium } from './atrium.js';
import { L4, officeSite as site, site as library } from './plan.js';
import { buildOffice } from './office.js';

const floor = site.y + L4 + .02;

export function openOffice(game, location) {
    const root = new THREE.Group(), solids = new Solids(), rooms = [], extra = [];
    const M = materials();
    buildOffice({ rooms, extra, solids });
    const temporary = corridor(M);
    const gallery = new Batch();
    library.frame([gallery], () => atrium(gallery, true));
    root.add(rooms[0].mesh(M), ...extra, temporary, gallery.mesh(M.lamp, { shadow:false }));
    let hall, loading, ready, retryAt = 0, disposed = false, leftOffice = false;
    const office = {
        world: { root },
        // Fetch just the adjoining rooms during the pullback. The campus
        // assets stay off the network until the visitor heads for the door.
        prepareHall() {
            hall ??= import('./fourthFloor.js').then(({buildFourth}) => {
                if (disposed || ready) return;
                const next = new Solids();
                const group = buildHall(buildFourth, next, M);
                this.hallSolids = next;
                temporary.visible = false;
                root.add(group);
            }).catch(error => console.warn('Fourth floor preview unavailable', error));
            return hall;
        },
        dispose() {
            disposed = true;
            ready?.terrain.dispose();
        },
        getTerrainHeight: () => floor,
        surfaceHeight: () => floor,
        move(x, z, nx, nz, feet) {
            const p = solids.push(nx, nz, .32, feet, feet + 1.8, x, z);
            if (this.hallSolids) return this.hallSolids.push(...p, .32, feet, feet + 1.8, x, z);
            // On a slow connection keep the player inside the short initial corridor.
            const [u,v] = site.to(...p);
            return v > 6 ? site.at(Math.max(5.8, Math.min(6.7, u)), Math.min(v, 8.2)) : p;
        },
        update(dt, time, eye) {
            if (!game.isRunning || game._travelInProgress || game.atlas.isActive) return;
            const [u,v] = site.to(eye.x, eye.z);
            const flying = eye.y > floor + 3.85;
            if (v >= 6.05 || flying) leftOffice = true;
            if (!loading && performance.now() >= retryAt && (leftOffice || v > 4.15 || (u < 7 && v > 3))) {
                this.prepareHall();
                loading = prepareCity(game, () => disposed).then(result => {
                    if (disposed) result?.terrain.dispose();
                    else ready = result;
                }).catch(error => {
                    console.error(error);
                    loading = null;
                    retryAt = performance.now() + 5000;
                    if (!disposed) game.showLocation('Campus unavailable · Retrying in a few seconds');
                });
            }
            if (!ready || !leftOffice) return;
            const destination = ready;
            ready = null; // transfer ownership before commit disposes the preview
            const { player } = game;
            const position = player.localPosition.clone().sub(destination.group.position);
            destination.terrain.root.add(this.monitor);
            game.scene.add(destination.group);
            game.commitLocation(destination);
            player.setLocationGroup(destination.group);
            player.localPosition.copy(position);
            player.updateCamera();
        }
    };
    game.scene.add(root);
    game.scene.background = new THREE.Color(0x73b6ee);
    game.currentLocationId = 'mchenryLibrary';
    game.currentLocation = location;
    game.currentRegion = 'city:santaCruz';
    game.locationGroup = root;
    game.locationContent = office;
}

function buildHall(buildFourth, solids, M) {
    const group = new THREE.Group(), signs = new Signs(2048);
    const day = new Batch(), glass = new Batch(), lamp = new Batch(), dark = new Batch();
    const ctx = { day, glass, lamp, dark, solids, site: library, rooms: [], extra: [],
        decks: { area() {} }, sign: library.signs(signs) };
    library.frame([day, glass, lamp, dark], () => buildFourth(ctx, {includeOffice:false}));
    // The stairs and elevator are supplied by the complete building.
    for (const [u,v,w,d] of [[31.3,7.9,.14,1.6],[28,3.18,6.8,.14]]) {
        solids.box(...library.at(u,v),w,d,library.rot,floor-1,floor+4.2,false);
        day.at(library.x,library.y,library.z,library.rot,b=>b.box(u,L4,v,w,4.2,d,'#c8c3b8'));
    }
    group.add(...ctx.rooms.map(room=>room.mesh(M)), ...ctx.extra, day.mesh(M.matte), lamp.mesh(M.lamp));
    if (!glass.empty) group.add(glass.mesh(M.glass));
    signs.meshes(group);
    return group;
}

async function prepareCity(game, cancelled) {
    // Import Santa Cruz directly. Atlas, interiors and other regions are
    // independent of the walk down the hall.
    const [{CityWorld}, {CityLocation}, {default:config}, {default:stops}] = await Promise.all([
        import('../../../city/CityWorld.js'), import('../../../city/CityLocation.js'),
        import('../index.js'), import('../destinations.js')
    ]);
    if (cancelled()) return;
    const terrain = new CityWorld(game.scene, config, {renderer:game.renderer, lowQuality:game.lite || undefined});
    const locData = stops.mchenryLibrary;
    try {
        await terrain.generate(undefined, locData, {background:true});
        if (cancelled()) { terrain.dispose(); return; }
        const {x,z} = terrain.gpsToLocal(locData.lat, locData.lon);
        const group = new THREE.Group();
        group.position.set(x,terrain.getElevationAtLocal(x,z),z);
        // No need to wait for distant street tiles from inside the building.
        await terrain.settle(x,z,{timeout:250,budget:4});
        const content = new CityLocation(group, null, terrain);
        return { locationId:'mchenryLibrary', targetRegion:'city:santaCruz',
            terrain, content, group, locData, changedRegion:true };
    } catch (error) {
        terrain.dispose();
        throw error;
    }
}

// Visible through the door until the rest of the floor is ready.
function corridor(M) {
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
    return b.mesh(M.lamp, { shadow: false });
}
