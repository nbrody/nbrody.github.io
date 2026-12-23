/** Offline sampled Chicago terrain, in metres with east +X and north -Z. */
import * as THREE from 'three';
import { elevationCoverage, sampleElevation } from '../geography/elevation.js';

// Cloud Gate, OpenStreetMap way 137060274.
export const CHICAGO_CENTER = { lat: 41.8826813, lon: -87.6233399 };
const LAT_METERS = 111000;
const LON_METERS = LAT_METERS * Math.cos(CHICAGO_CENTER.lat * Math.PI / 180);
export const gpsToLocal = (lat, lon) => ({ x: (lon - CHICAGO_CENTER.lon) * LON_METERS, z: -(lat - CHICAGO_CENTER.lat) * LAT_METERS });
export const localToGps = (x, z) => ({ lat: CHICAGO_CENTER.lat - z / LAT_METERS, lon: CHICAGO_CENTER.lon + x / LON_METERS });
export const getElevation = (lat, lon) => {
    const grid = elevationCoverage('chicago');
    // Preserve continuity at the edge of the offline grid, rather than
    // dropping the world to sea level outside the available measurements.
    const clampedLat = THREE.MathUtils.clamp(lat, grid.south, grid.north);
    const clampedLon = THREE.MathUtils.clamp(lon, grid.west, grid.east);
    return sampleElevation('chicago', clampedLat, clampedLon);
};

// A simplified line through the west shore of OSM's Monroe Harbor relation
// 17766901. The far north/south extensions are deliberately approximate.
const HARBOR_SHORE = [
    [41.93, -87.6101], [41.891, -87.6101], [41.88408, -87.61276],
    [41.88362, -87.612795], [41.88315, -87.613105], [41.88277, -87.613706],
    [41.88252, -87.614765], [41.88249, -87.615505], [41.88232, -87.616110],
    [41.88178, -87.616522], [41.88051, -87.616500], [41.87978, -87.616394],
    [41.87783, -87.616328], [41.87592, -87.616215], [41.87395, -87.616243],
    [41.87178, -87.616299], [41.86930, -87.616244], [41.86830, -87.615374],
    [41.84, -87.615374]
].map(([lat, lon]) => gpsToLocal(lat, lon));
export const LAKE_LEVEL = 176.6; // approximate historical mean, not a live reading
export function lakeShoreX(z) {
    if (z <= HARBOR_SHORE[0].z) return HARBOR_SHORE[0].x;
    for (let i = 1; i < HARBOR_SHORE.length; i++) {
        const a = HARBOR_SHORE[i - 1], b = HARBOR_SHORE[i];
        if (z <= b.z) return THREE.MathUtils.lerp(a.x, b.x, (z - a.z) / (b.z - a.z));
    }
    return HARBOR_SHORE.at(-1).x;
}

export class ChicagoTerrain {
    constructor(scene) { this.scene = scene; this.objects = []; this.addedObjects = this.objects; }
    add(object) { this.scene.add(object); this.objects.push(object); }
    async generate() {
        const geometry = new THREE.PlaneGeometry(10000, 10000, 128, 128);
        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) positions.setZ(i, this.getElevationAtLocal(positions.getX(i), -positions.getY(i)));
        geometry.computeVertexNormals();
        const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x738c68, roughness: 1 }));
        ground.name = 'Chicago regional terrain'; ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.noCollision = true;
        this.terrainMesh = ground; this.add(ground);
        const lakeOutline = new THREE.Shape();
        lakeOutline.moveTo(lakeShoreX(-5000), 5000);
        // World Z is the negative of this shape's Y after the -90° rotation.
        for (let z = -4900; z <= 5000; z += 100) lakeOutline.lineTo(lakeShoreX(z), -z);
        lakeOutline.lineTo(5000, -5000); lakeOutline.lineTo(5000, 5000); lakeOutline.closePath();
        const lake = new THREE.Mesh(new THREE.ShapeGeometry(lakeOutline),
            new THREE.MeshStandardMaterial({ color: 0x568b9b, roughness: .48, metalness: .1, side: THREE.DoubleSide }));
        lake.name = 'Lake Michigan'; lake.rotation.x = -Math.PI / 2; lake.position.y = LAKE_LEVEL;
        lake.userData.noCollision = true; this.lakeMesh = lake; this.add(lake);
        this.add(new THREE.HemisphereLight(0xc9e5ff, 0x637159, 1.7));
        this.add(new THREE.AmbientLight(0xffffff, .4));
        const sun = new THREE.DirectionalLight(0xffedd3, 1.5); sun.position.set(-300, 500, 200); this.add(sun);
    }
    getElevationAtLocal(x, z) {
        if (x > lakeShoreX(z)) return LAKE_LEVEL - 2;
        const { lat, lon } = localToGps(x, z), sampled = getElevation(lat, lon);
        // Millennium Park is a constructed platform over railway and parking;
        // use a level walkable core, then blend to the sampled regional DEM.
        const base = getElevation(CHICAGO_CENTER.lat, CHICAGO_CENTER.lon);
        const t = THREE.MathUtils.clamp((Math.hypot(x, z) - 500) / 400, 0, 1);
        const smooth = t * t * (3 - 2 * t);
        return base + (sampled - base) * smooth;
    }
    dispose() {
        for (const object of this.objects) {
            this.scene.remove(object); object.geometry?.dispose();
            if (Array.isArray(object.material)) object.material.forEach(m => m.dispose()); else object.material?.dispose();
            object.dispose?.();
        }
        this.objects = [];
    }
}
