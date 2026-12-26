/**
 * Atlas - Hierarchical Globe Navigation
 * Press M to open atlas. Drill down: World → Continent → State → City → Ground
 * Each level shows only its direct children as markers.
 * Custom cartoon globe with procedural land/ocean coloring.
 */

import * as THREE from 'three';
import { gpsToLocal, getElevation } from './santaCruz/santaCruz.js';
import { SANTA_CRUZ_LOCATIONS } from './santaCruz/locations.js';
import { REGIONAL_LOCATIONS } from './regionalLocations.js';
import { CITY_NODES, cityChildren, cityOf } from './cities/index.js';
import { TripleClick } from './boost.js';

/** Arrival points of the Santa Cruz city that belong to the university. */
const CAMPUS = ['mchenryLibrary', 'lot101'];

// Hierarchical location tree
//
//   world
//     northAmerica
//       western    → norcal → bayArea / santaCruz / yosemite
//                    socal  → santaBarbara / la
//                    arizona → sedona
//       canada     → banff / montreal / britishColumbia
//       mexico     → cabo / mexicoCity
//       newYork    → nyc
//       illinois   → chicago / chillicothe
//       caribbean  → barbuda
//       idaho      → boise
//       hawaii     → maui
//       texas, florida (placeholder states)
//     eurasia
//       europe  → paris / london
//       asia    → tokyo / mumbai / singapore
//     southAmerica
//       brazil  → rioDeJaneiro
//     africa, australia (placeholder continents)
const LOCATION_TREE = {
    world: {
        children: ['northAmerica', 'eurasia', 'southAmerica', 'africa', 'australia']
    },
    northAmerica: {
        children: ['western', 'canada', 'mexico', 'caribbean', 'newYork', 'illinois',
                   'idaho', 'hawaii', 'texas', 'florida'],
        focusLat: 45, focusLon: -100, focusHeight: 4000000
    },
    eurasia:      { children: ['europe', 'asia'], focusLat: 50,  focusLon: 40,    focusHeight: 5000000 },
    southAmerica: { children: ['brazil'],         focusLat: -20, focusLon: -60,   focusHeight: 4000000 },
    africa:       { children: [], focusLat: 10,  focusLon: 20,    focusHeight: 4000000 },
    australia:    { children: [], focusLat: -25, focusLon: 135,   focusHeight: 3000000 },

    // Regional layer (under a continent)
    western: {
        children: ['norcal', 'socal', 'arizona', 'nevada'],
        focusLat: 36.0, focusLon: -116.5, focusHeight: 1900000
    },

    // Country-level folders under North America
    canada: {
        children: ['banff', 'montreal', 'britishColumbia'],
        focusLat: 56.13, focusLon: -106.35, focusHeight: 3500000
    },
    mexico: {
        children: ['cabo', 'mexicoCity'],
        focusLat: 23.63, focusLon: -102.55, focusHeight: 2500000
    },
    caribbean: {
        children: ['barbuda'],
        focusLat: 18, focusLon: -64, focusHeight: 1300000
    },

    // Country folders inside Eurasia
    europe: {
        children: ['paris', 'london'],
        focusLat: 50.0, focusLon: 5.0, focusHeight: 2500000
    },
    asia: {
        children: ['tokyo', 'mumbai', 'singapore'],
        focusLat: 30.0, focusLon: 100.0, focusHeight: 4500000
    },

    // Country folder inside South America
    brazil: {
        children: ['rioDeJaneiro'],
        focusLat: -10.0, focusLon: -55.0, focusHeight: 2500000
    },

    // State-level folders / leaves
    newYork:         { children: ['nyc'],     focusLat: 40.71, focusLon: -74.01,  focusHeight: 600000 },
    illinois:        { children: ['chicago', 'chillicothe'], focusLat: 40.00, focusLon: -89.00,  focusHeight: 600000 },
    idaho:           { children: ['boise'],   focusLat: 44.07, focusLon: -114.74, focusHeight: 600000 },
    hawaii:          { children: ['maui'],    focusLat: 20.80, focusLon: -156.00, focusHeight: 600000 },
    texas:           { children: [],          focusLat: 31.97, focusLon: -99.90,  focusHeight: 600000 },
    britishColumbia: { children: [],          focusLat: 53.73, focusLon: -127.65, focusHeight: 600000 },
    florida:         { children: [],          focusLat: 27.66, focusLon: -81.52,  focusHeight: 600000 },

    // Sub-regions
    norcal: {
        children: ['bayArea', 'santaCruz', 'monterey', 'carmelArea', 'bigSurCoast', 'russianRiver', 'yosemite'],
        focusLat: 37.4, focusLon: -121.8, focusHeight: 400000
    },
    socal: {
        children: ['santaBarbara', 'la', 'lagunaBeach'],
        focusLat: 34.3, focusLon: -118.5, focusHeight: 400000
    },
    arizona: {
        children: ['sedona'],
        focusLat: 34.87, focusLon: -111.76, focusHeight: 550000
    },

    nevada: { children: ['vegas'], focusLat: 38.8, focusLon: -116.4, focusHeight: 550000 },

    // City clusters
    bayArea: {
        children: ['berkeley', 'sanFrancisco', 'eastBay', 'paloAlto', 'stanford'],
        focusLat: 37.75, focusLon: -122.40, focusHeight: 80000
    },
    santaCruz: {
        children: ['ucsc', ...cityChildren('santaCruz').filter(id => !CAMPUS.includes(id))],
        focusLat: 36.9741, focusLon: -122.0308, focusHeight: 16000
    },
    santaBarbara: {
        children: cityChildren('santaBarbara'),
        focusLat: 34.426, focusLon: -119.749, focusHeight: 28000
    },
    lagunaBeach: {
        children: cityChildren('lagunaBeach'),
        focusLat: 33.525, focusLon: -117.772, focusHeight: 14000
    },
    la: {
        children: ['topanga', ...cityChildren('la'), 'malibu', 'ucla'],
        focusLat: 34.015, focusLon: -118.6, focusHeight: 47000
    },

    // Campus group (drills to specific buildings)
    ucsc: {
        children: [...CAMPUS, 'ucscCampus'],
        focusLat: 36.9958, focusLon: -122.0572, focusHeight: 1700
    },

    // NorCal city + nature leaves
    berkeley:     { children: [], focusLat: 37.8719, focusLon: -122.2578, focusHeight: 6000 },
    carmelArea: { children: cityChildren('carmelArea'), focusLat:36.51, focusLon:-121.835, focusHeight:30000 },
    bigSurCoast: { children: cityChildren('bigSurCoast'), focusLat:36.296, focusLon:-121.833, focusHeight:49000 },
    monterey:     { children: [], focusLat: 36.618293, focusLon: -121.9013432, focusHeight: 8000 },
    russianRiver: { children: [], focusLat: 38.50000, focusLon: -122.99417, focusHeight: 8000 },
    sanFrancisco: { children: [], focusLat: 37.7955487, focusLon: -122.3934746, focusHeight: 10000 },
    eastBay:      { children: cityChildren('eastBay'), focusLat: 37.839, focusLon: -122.26, focusHeight: 18000 },
    paloAlto:     { children: [], focusLat: 37.4419, focusLon: -122.1430, focusHeight: 8000 },
    stanford:     { children: [], focusLat: 37.42692, focusLon: -122.17052, focusHeight: 6000 },
    yosemite:     { children: [], focusLat: 37.8651, focusLon: -119.5383, focusHeight: 60000 },

    // Santa Barbara area leaves
    // (arrival points inside the real-data cities take their position from js/cities)

    // LA area leaves
    topanga: { children: [], focusLat: 34.0934, focusLon: -118.6020, focusHeight: 4000 },
    venice:  { children: [], focusLat: 33.9850, focusLon: -118.4695, focusHeight: 5000 },
    santaMonica: { children: [], focusLat: 34.009924, focusLon: -118.496405, focusHeight: 5000 },
    malibu:  { children: [], focusLat: 34.0023179, focusLon: -118.8062573, focusHeight: 6500 },
    ucla:    { children: [], focusLat: 34.0689, focusLon: -118.4452, focusHeight: 5000 },
    laguna:  { children: [], focusLat: 33.5427, focusLon: -117.7854, focusHeight: 5000 },

    // North America leaves (non-California)
    nyc:      { children: [], focusLat: 40.7128, focusLon: -74.0060,  focusHeight: 20000 },
    chicago:  { children: cityChildren('chicago'), focusLat: 41.9300, focusLon: -87.6350, focusHeight: 62000 },
    chillicothe: { children: [], focusLat: 40.893847, focusLon: -89.503581, focusHeight: 8000 },
    barbuda:  { children: [], focusLat: 17.549845, focusLon: -61.766146, focusHeight: 8000 },
    boise:    { children: [], focusLat: 43.60488, focusLon: -116.20634, focusHeight: 10000 },
    maui:     { children: [], focusLat: 20.7984, focusLon: -156.3319, focusHeight: 40000 },
    sedona:   { children: [], focusLat: 34.8245, focusLon: -111.8063, focusHeight: 12000 },
    vegas:    { children: [], focusLat: 36.1182, focusLon: -115.1714, focusHeight: 12000 },
    banff:    { children: [], focusLat: 51.1784, focusLon: -115.5708, focusHeight: 60000 },
    montreal: { children: cityChildren('montreal'), focusLat: 45.507, focusLon: -73.569, focusHeight: 12000 },
    cabo:     { children: [], focusLat: 22.8905, focusLon: -109.9167, focusHeight: 12000 },
    mexicoCity: { children: [], focusLat: 19.4326, focusLon: -99.1332, focusHeight: 20000 },

    // Europe leaves
    paris:  { children: [], focusLat: 48.8566, focusLon: 2.3522,  focusHeight: 15000 },
    london: { children: [], focusLat: 51.5074, focusLon: -0.1278, focusHeight: 15000 },

    // Asia leaves
    tokyo:     { children: [], focusLat: 35.6762, focusLon: 139.6503, focusHeight: 25000 },
    mumbai:    { children: [], focusLat: 19.0760, focusLon: 72.8777,  focusHeight: 18000 },
    singapore: { children: [], focusLat: 1.292851966, focusLon: 103.7796155, focusHeight: 10000 },

    // South America leaves
    rioDeJaneiro: { children: [], focusLat: -22.9068, focusLon: -43.1729, focusHeight: 20000 }
};

export class Atlas {
    constructor(mathWorld) {
        this.mathWorld = mathWorld;
        this.isActive = false;

        // Navigation state
        this.currentNode = 'world';  // Current drill-down node
        this.navStack = [];          // Stack of parent nodes for back-navigation
        this.selectedIndex = 0;      // Keyboard/mouse-highlighted child in current folder
        this.cameraAnimation = 0;

        // Store camera state when entering atlas
        this.savedCameraPosition = null;
        this.savedCameraQuaternion = null;
        this.savedPlayerEnabled = false;

        // Location markers (3D objects in the scene)
        this.markers = {};          // locationId -> THREE.Group
        this.markerGroup = null;

        // Globe
        this.globe = null;
        this.radius = 6371000;
        // Geography is initially expressed relative to Santa Cruz. Re-anchor
        // the whole map around the active scene before every ascent.
        this.mapFrame = new THREE.Group();
        this.mathWorld.scene.add(this.mapFrame);

        // Raycaster for clicking markers
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        // UI overlay
        this.overlay = document.getElementById('atlas-overlay');

        this.setupGlobe();
        this.setupMarkers();
        this.setupEventListeners();
    }

    // ==================== GLOBE ====================

    setupGlobe() {
        this.globe = this.createCartoonGlobe();
        this.globe.position.set(0, -this.radius, 0);
        this.globe.visible = false;

        // Rotate globe so Santa Cruz is at world origin (0, radius, 0) on the sphere surface
        const scLat = 36.97;
        const scLon = -122.03;
        this.globe.rotation.y = (-scLon - 90) * (Math.PI / 180);
        this.globe.rotation.x = (scLat - 90) * (Math.PI / 180);

        this.mapFrame.add(this.globe);

        // Load high-resolution coastline data and render to texture
        this.loadCoastlines();
    }

    createCartoonGlobe() {
        const segments = 96;
        const geometry = new THREE.SphereGeometry(this.radius, segments, segments);

        // Start with a basic ocean-colored material; coastline texture applied later
        // The map should remain legible regardless of the current region's lights.
        const material = new THREE.MeshBasicMaterial({
            color: 0x1a5276,
            transparent: true,
            opacity: 0.95
        });

        const mesh = new THREE.Mesh(geometry, material);

        // Atmosphere glow
        const atmosGeo = new THREE.SphereGeometry(this.radius * 1.025, 48, 48);
        const atmosMat = new THREE.MeshBasicMaterial({
            color: 0x88CCFF,
            transparent: true,
            opacity: 0.12,
            side: THREE.BackSide
        });
        mesh.add(new THREE.Mesh(atmosGeo, atmosMat));

        return mesh;
    }

    /**
     * Bundle Natural Earth land rather than depending on a cross-origin fetch.
     * At city zoom a global texture gives only a handful of pixels to the entire
     * view, so render a local crop and remap the globe's equirectangular UVs.
     * Natural Earth 1:50m land is public domain: naturalearthdata.com.
     */
    loadCoastlines() {
        // A lightweight offline fallback keeps land visible even if this asset
        // is missing or a server cannot load it. Detailed data replaces it.
        this.landFeatures = [{ geometry: { type: 'Polygon', coordinates: [[
            [-168,72],[-141,69],[-129,55],[-125,48],[-124,42],[-122,38],
            [-117,33],[-112,28],[-105,24],[-97,26],[-90,29],[-82,25],
            [-80,31],[-75,37],[-67,45],[-60,51],[-75,60],[-95,70],[-130,72],[-168,72]
        ]] } }];
        this.updateMapTexture();
        fetch(new URL('../assets/ne_50m_land.geojson', import.meta.url))
            .then(response => {
                if (!response.ok) throw new Error(`Map data: ${response.status}`);
                return response.json();
            })
            .then(data => {
                if (!Array.isArray(data.features)) throw new Error('Invalid map data');
                this.landFeatures = data.features;
                this.updateMapTexture();
            })
            .catch(error => console.warn('Using simplified offline atlas map:', error));
    }

    updateMapTexture() {
        if (!this.globe || !this.landFeatures) return;
        const node = LOCATION_TREE[this.currentNode];
        const height = node?.focusHeight ?? 15000000;
        const isLocal = Number.isFinite(node?.focusLat) && Number.isFinite(node?.focusLon) && height < 1000000;
        const lat = node?.focusLat ?? 0, lon = node?.focusLon ?? 0;
        const latSpan = isLocal ? Math.min(180, Math.max(3, Math.max(height, 80000) * 5 / 111000)) : 180;
        const lonSpan = isLocal ? Math.min(360, latSpan * 2 / Math.max(0.3, Math.cos(lat * Math.PI / 180))) : 360;
        const left = isLocal ? lon - lonSpan / 2 : -180;
        const bottom = isLocal ? lat - latSpan / 2 : -90;
        const top = bottom + latSpan;
        const canvas = document.createElement('canvas');
        canvas.width = 2048;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#397b93';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#95ae82';
        ctx.strokeStyle = '#d6d0a0';
        ctx.lineWidth = 2;
        for (const feature of this.landFeatures) {
            const geometry = feature.geometry;
            if (!geometry) continue;
            const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] :
                geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
            for (const polygon of polygons) {
                ctx.beginPath();
                for (const ring of polygon) {
                    for (let i = 0; i < ring.length; i++) {
                        const x = (ring[i][0] - left) / lonSpan * canvas.width;
                        const y = (top - ring[i][1]) / latSpan * canvas.height;
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    }
                    ctx.closePath();
                }
                ctx.fill('evenodd');
                ctx.stroke();
            }
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.repeat.set(360 / lonSpan, 180 / latSpan);
        texture.offset.set(-(left + 180) / lonSpan, -(bottom + 90) / latSpan);
        const old = this.globe.material.map;
        this.globe.material.map = texture;
        this.globe.material.color.set(0xffffff);
        this.globe.material.needsUpdate = true;
        if (old) old.dispose();
    }

    drawGeoJSONFeature(ctx, feature, w, h) {
        const geom = feature.geometry;
        if (!geom) return;

        const traceRing = (coords) => {
            for (let i = 0; i < coords.length; i++) {
                const [lon, lat] = coords[i];
                const x = ((lon + 180) / 360) * w;
                const y = ((90 - lat) / 180) * h;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
        };

        const drawPolygon = (rings) => {
            // All rings in one path: outer boundary + holes handled by evenodd
            ctx.beginPath();
            for (const ring of rings) traceRing(ring);
            ctx.fill('evenodd');
        };

        if (geom.type === 'Polygon') {
            drawPolygon(geom.coordinates);
        } else if (geom.type === 'MultiPolygon') {
            for (const polygon of geom.coordinates) {
                drawPolygon(polygon);
            }
        }
    }

    strokeGeoJSONFeature(ctx, feature, w, h) {
        const geom = feature.geometry;
        if (!geom) return;

        const strokeRing = (coords) => {
            ctx.beginPath();
            for (let i = 0; i < coords.length; i++) {
                const [lon, lat] = coords[i];
                const x = ((lon + 180) / 360) * w;
                const y = ((90 - lat) / 180) * h;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.stroke();
        };

        if (geom.type === 'Polygon') {
            for (const ring of geom.coordinates) strokeRing(ring);
        } else if (geom.type === 'MultiPolygon') {
            for (const polygon of geom.coordinates) {
                for (const ring of polygon) strokeRing(ring);
            }
        }
    }

    applyLatitudeColoring(ctx, w, h) {
        // Add subtle latitude-based tints (deserts, snow, tropics)
        const imageData = ctx.getImageData(0, 0, w, h);
        const d = imageData.data;

        for (let y = 0; y < h; y++) {
            const lat = 90 - (y / h) * 180;
            const absLat = Math.abs(lat);

            for (let x = 0; x < w; x++) {
                const idx = (y * w + x) * 4;
                const r = d[idx], g = d[idx + 1], b = d[idx + 2];

                // Only tint land pixels (green-ish)
                if (g > r && g > b) {
                    let nr = r, ng = g, nb = b;

                    // Tropical: brighter green near equator
                    if (absLat < 20) {
                        const t = 1 - absLat / 20;
                        ng = Math.min(255, g + t * 25);
                    }
                    // Desert bands (20-35 degrees)
                    if (absLat > 20 && absLat < 35) {
                        const lon = (x / w) * 360 - 180;
                        // Deserts mainly in specific longitude bands
                        const desertLon = (lon > -20 && lon < 60) || (lon > 70 && lon < 120) || (lon > -120 && lon < -100);
                        if (desertLon) {
                            const t = 1 - Math.abs(absLat - 27.5) / 7.5;
                            nr = Math.min(255, r + t * 60);
                            ng = Math.min(255, g + t * 30);
                            nb = Math.min(255, b + t * 10);
                        }
                    }
                    // Snow/tundra at high latitudes
                    if (absLat > 60) {
                        const t = Math.min(1, (absLat - 60) / 25);
                        nr = r + (240 - r) * t;
                        ng = g + (240 - g) * t;
                        nb = b + (245 - b) * t;
                    }

                    d[idx] = Math.min(255, nr);
                    d[idx + 1] = Math.min(255, ng);
                    d[idx + 2] = Math.min(255, nb);
                }
            }
        }
        ctx.putImageData(imageData, 0, 0);
    }

    // ==================== MARKERS ====================

    setupMarkers() {
        this.markerGroup = new THREE.Group();
        this.markerGroup.visible = false;
        this.mapFrame.add(this.markerGroup);

        // Create markers for ALL locations (local + regional)
        for (const [id, data] of Object.entries(SANTA_CRUZ_LOCATIONS)) {
            const marker = this.createMarker(id, data, 'local');
            this.markers[id] = marker;
            this.markerGroup.add(marker);
        }

        for (const [id, data] of Object.entries(REGIONAL_LOCATIONS)) {
            const marker = this.createMarker(id, data, 'regional');
            this.markers[id] = marker;
            this.markerGroup.add(marker);
        }

        // Start with all hidden - showCurrentLevel() will reveal the right ones
        Object.values(this.markers).forEach(m => m.visible = false);
    }

    createMarker(locationId, locData, category = 'local') {
        const marker = new THREE.Group();
        marker.userData = {
            locationId,
            category,
            ...locData
        };

        if (category === 'local') {
            const [lat, lon] = locData.pin || [locData.lat, locData.lon], local = gpsToLocal(lat, lon);
            const elevation = getElevation(lat, lon);
            marker.position.set(local.x, elevation + 40, local.z);
        } else {
            // Spherical projection for regional markers
            const phi = (90 - locData.lat) * (Math.PI / 180);
            const theta = (locData.lon) * (Math.PI / 180);
            const r = this.radius + 100;

            const p = new THREE.Vector3();
            p.setFromSphericalCoords(r, phi, theta + Math.PI / 2);

            const scLat = 36.97, scLon = -122.03;
            const rotY = new THREE.Matrix4().makeRotationY((-scLon - 90) * (Math.PI / 180));
            const rotX = new THREE.Matrix4().makeRotationX((scLat - 90) * (Math.PI / 180));

            p.applyMatrix4(rotY);
            p.applyMatrix4(rotX);

            marker.position.set(p.x, p.y - this.radius, p.z);
            // Orient pins and rings to the local surface instead of world-up.
            marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
        }

        // Smaller marker: pin + sphere + ring
        const markerHeight = 400;
        const sphereSize = 180;

        const hasContent = locData.hasContent;
        const hasChildren = LOCATION_TREE[locationId] && LOCATION_TREE[locationId].children.length > 0;

        // Pin
        const pinGeo = new THREE.ConeGeometry(120, markerHeight, 8);
        const pinColor = hasContent ? 0xFF9900 : (hasChildren ? 0x4488CC : 0x666666);
        const pinEmissive = hasContent ? 0xFF6600 : (hasChildren ? 0x224466 : 0x222222);
        const pinMat = new THREE.MeshStandardMaterial({
            color: pinColor,
            emissive: pinEmissive,
            emissiveIntensity: 0.5,
            transparent: true,
            opacity: 0.95
        });
        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.rotation.x = Math.PI;
        pin.position.y = markerHeight / 2;
        marker.add(pin);

        // Sphere
        const sphereGeo = new THREE.SphereGeometry(sphereSize, 12, 12);
        const sphereMat = new THREE.MeshStandardMaterial({
            color: hasContent ? 0xFFAA00 : (hasChildren ? 0x55AADD : 0x999999),
            emissive: hasContent ? 0xFFAA00 : (hasChildren ? 0x3388BB : 0x333333),
            emissiveIntensity: 0.8,
            transparent: true,
            opacity: 1.0
        });
        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
        sphere.position.y = markerHeight + sphereSize;
        marker.add(sphere);

        // Pulsing ring
        const ringGeo = new THREE.RingGeometry(sphereSize * 1.3, sphereSize * 1.7, 24);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0xFFFFFF,
            transparent: true,
            opacity: 0.6,
            side: THREE.DoubleSide
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = markerHeight + sphereSize;
        marker.add(ring);

        return marker;
    }

    // ==================== NAVIGATION ====================

    setupEventListeners() {
        this.mathWorld.canvas.addEventListener('click', (e) => this.onClick(e));
        this.mathWorld.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
    }

    handleKeyDown(e) {
        if (this.traveling) {
            if (e.code === 'Escape' && this.cancelTravel) this.cancelTravel();
            return true;
        }
        // Text entry and native button activation must retain their normal behavior.
        const target = e.target;
        const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
        if (this.isActive && isTyping && e.code !== 'Escape') return false;
        if (this.isActive && target && target.closest('button') &&
            (e.code === 'Enter' || e.code === 'Space')) return false;
        if (e.code === 'KeyM') {
            this.toggle();
            return true;
        }
        if (!this.isActive) return false;

        if (e.code === 'Escape') {
            this.goBack();
            return true;
        }

        const children = this.getCurrentChildrenIds();

        if (e.code === 'ArrowDown' || e.code === 'KeyJ') {
            if (children.length === 0) return true;
            this.selectedIndex = (this.selectedIndex + 1) % children.length;
            this.refreshListSelection(true);
            return true;
        }
        if (e.code === 'ArrowUp' || e.code === 'KeyK') {
            if (children.length === 0) return true;
            this.selectedIndex = (this.selectedIndex - 1 + children.length) % children.length;
            this.refreshListSelection(true);
            return true;
        }
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
            if (children.length === 0) return true;
            const id = children[this.selectedIndex];
            if (id) this.activateChild(id);
            return true;
        }
        // Swallow other movement/action keys so they don't leak to the page
        // (player is disabled, but keeping focus semantics tidy).
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
            return true;
        }
        return false;
    }

    // ---------- Children / selection helpers ----------

    getCurrentChildrenIds() {
        const tree = LOCATION_TREE[this.currentNode];
        return tree ? tree.children : [];
    }

    getLocationMeta(id) {
        return REGIONAL_LOCATIONS[id] || SANTA_CRUZ_LOCATIONS[id] || null;
    }

    /**
     * folder — has children, user can drill down
     * leaf   — no children but hasContent, user can visit
     * locked — neither (greyed out)
     */
    childStatus(id) {
        const tree = LOCATION_TREE[id];
        const meta = this.getLocationMeta(id);
        const hasChildren = !!(tree && tree.children.length > 0);
        const hasContent = !!(meta && meta.hasContent);
        if (hasChildren) return 'folder';
        if (hasContent) return 'leaf';
        return 'locked';
    }

    activateChild(id) {
        const status = this.childStatus(id);
        if (status === 'folder') {
            this.drillDown(id);
        } else if (status === 'leaf') {
            this.selectLocation(id);
        } else {
            this.flashLocked(id);
        }
    }

    clampSelectedIndex() {
        const children = this.getCurrentChildrenIds();
        if (children.length === 0) {
            this.selectedIndex = 0;
        } else {
            this.selectedIndex = Math.max(0, Math.min(this.selectedIndex, children.length - 1));
        }
    }

    toggle() {
        if (this.isActive) {
            // M zooms OUT one level each press
            this.zoomOut();
        } else {
            this.open();
        }
    }

    /**
     * M key zooms out: santaCruz → california → northAmerica → world → close
     */
    zoomOut() {
        if (this.currentNode === 'world' && this.navStack.length === 0) {
            this.returnToWorld();
            return;
        }
        // Go up one level
        this.goBack();
    }

    open() {
        if (this.isActive) return;
        if (this.mathWorld.introPhase !== 'ready') return;

        this.isActive = true;
        this.anchorMapToCurrentLocation();

        // Open at the current destination's parent, with its real ancestry.
        const path = this.pathTo(this.mathWorld.currentLocationId) ||
            this.pathTo(CITY_NODES[cityOf(this.mathWorld.currentRegion)] || ({ bayArea: 'bayArea', santaBarbara: 'santaBarbara',
                laBasin: 'la', laguna: 'laguna', sedona: 'sedona', vegas: 'vegas', chicago: 'chicago', barbuda: 'barbuda', chillicothe: 'chillicothe', russianRiver: 'russianRiver', santaMonica: 'santaMonica', malibu: 'malibu', boise: 'boise', singapore: 'singapore', santaCruz: 'santaCruz' })[this.mathWorld.currentRegion]) || ['world'];
        if (path.length > 1 && this.childStatus(path[path.length - 1]) !== 'folder') path.pop();
        const startNode = path[path.length - 1];
        this.currentNode = startNode;
        this.navStack = path.slice(0, -1);
        this.selectedIndex = 0;

        // Exit pointer lock
        if (document.pointerLockElement) {
            document.exitPointerLock();
        }

        // Save camera state
        this.savedCameraPosition = this.mathWorld.camera.position.clone();
        this.savedCameraQuaternion = this.mathWorld.camera.quaternion.clone();
        this.savedPlayerEnabled = this.mathWorld.player.enabled;
        // Regional implementations expose different meshes (including very
        // large Pacific/bay water planes), so preserve the actual tracked
        // objects instead of assuming every region is named like Santa Cruz.
        this.savedTerrainState = (this.mathWorld.terrain?.addedObjects || this.mathWorld.terrain?.objects || [])
            .filter(object => !object.isLight)
            .map(object => ({ object, visible: object.visible,
                materials: (Array.isArray(object.material) ? object.material : [object.material])
                    .filter(Boolean).map(material => ({ material, opacity: material.opacity })) }));
        this.savedLocationVisible = this.mathWorld.locationGroup?.visible;

        // Hide the gameplay legend while the atlas is open, preserving the
        // player's preference for when they return to the world.
        const controlsHint = this.mathWorld.controlsHint;
        this.controlsHintWasHidden = controlsHint?.classList.contains('hidden');
        controlsHint?.classList.add('hidden');

        // Disable player
        this.mathWorld.player.disable();
        this.mathWorld.isRunning = false;

        if (this.mathWorld.mobileControls) {
            this.mathWorld.mobileControls.disable();
        }

        // Show markers and globe
        this.markerGroup.visible = true;
        this.globe.visible = true;

        // Show overlay
        this.showOverlay();

        // Push fog back
        this.mathWorld.scene.fog.far = 100000000;
        this.mathWorld.scene.fog.near = 50000000;

        this.mathWorld.clickToLook.classList.add('hidden');

        // Ensure cursor is visible for Atlas interaction
        this.mathWorld.canvas.style.cursor = 'default';

        // Animate to the starting cluster view.
        const startTree = LOCATION_TREE[startNode];
        const targetPos = startNode === 'world' ? this.worldOverviewPosition() :
            this.resolveCameraTarget(startNode, startTree, startTree.focusHeight || 4000000);
        this.animateCameraTo(targetPos, 1.0);

        this.showCurrentLevel();
    }

    close({ resume = true } = {}) {
        if (!this.isActive) return;

        this.isActive = false;
        this.cameraAnimation++; // Cancel any pending camera transition.
        this.currentNode = 'world';
        this.navStack = [];

        // Hide everything
        this.markerGroup.visible = false;
        this.globe.visible = false;

        this.hideOverlay();
        if (this.mathWorld.controlsHint && this.controlsHintWasHidden === false) {
            this.mathWorld.controlsHint.classList.remove('hidden');
        }

        // Restore camera
        if (this.savedCameraPosition) {
            this.mathWorld.camera.position.copy(this.savedCameraPosition);
            this.mathWorld.camera.quaternion.copy(this.savedCameraQuaternion);
        }

        // A travel transition owns controls until it succeeds or fails.
        if (resume) {
            this.mathWorld.player.enable();
            this.mathWorld.isRunning = true;
            if (this.mathWorld.mobileControls && this.mathWorld.mobileControls.isTouch()) {
                this.mathWorld.mobileControls.enable();
            } else {
                setTimeout(() => this.mathWorld.requestPointerLock(), 100);
            }
        }

        // Restore exact visibility and opacity, including region-specific water
        // planes and deliberately hidden objects (such as an exterior interior).
        for (const state of this.savedTerrainState || []) {
            state.object.visible = state.visible;
            for (const entry of state.materials) entry.material.opacity = entry.opacity;
        }
        this.savedTerrainState = [];
        if (this.mathWorld.locationGroup && this.savedLocationVisible !== undefined) {
            this.mathWorld.locationGroup.visible = this.savedLocationVisible;
        }

        // Restore fog + background to the current region's atmosphere
        // (the flight loop retints/rescales fog with altitude).
        this.mathWorld._applyRegionAtmosphere(this.mathWorld.currentRegion);

        // Restore ambient light
        const ambient = this.mathWorld.scene.children.find(c => c.isAmbientLight);
        if (ambient) {
            ambient.intensity = 0.5;
        }
    }

    /**
     * Drill down into a location node: push current onto stack, show its children
     */
    drillDown(nodeId) {
        const tree = LOCATION_TREE[nodeId];
        if (!tree || tree.children.length === 0) return false;

        this.navStack.push(this.currentNode);
        this.currentNode = nodeId;
        this.selectedIndex = 0;
        this.showCurrentLevel();

        // Animate camera to focus on this node
        const focusHeight = tree.focusHeight || 15000000;
        let targetPos;

        targetPos = this.resolveCameraTarget(nodeId, tree, focusHeight);

        this.animateCameraTo(targetPos, 0.8);
        this.updateOverlay();
        return true;
    }

    /**
     * Go back up one level
     */
    goBack() {
        if (this.navStack.length === 0) {
            this.returnToWorld();
            return;
        }

        this.currentNode = this.navStack.pop();
        this.selectedIndex = 0;
        this.showCurrentLevel();

        const tree = LOCATION_TREE[this.currentNode];
        let targetPos;
        if (this.currentNode === 'world') {
            targetPos = this.worldOverviewPosition();
        } else if (tree) {
            const focusHeight = tree.focusHeight || 4000000;
            targetPos = this.resolveCameraTarget(this.currentNode, tree, focusHeight);
        } else {
            targetPos = this.worldOverviewPosition();
        }

        this.animateCameraTo(targetPos, 0.8);
        this.updateOverlay();
    }

    // Find a route by walking the actual tree rather than maintaining a second
    // hand-written ancestry table as destinations are added.
    pathTo(target, node = 'world', path = []) {
        if (!target) return null;
        const next = [...path, node];
        if (node === target) return next;
        for (const child of (LOCATION_TREE[node]?.children || [])) {
            const found = this.pathTo(target, child, next);
            if (found) return found;
        }
        return null;
    }

    navigateToAncestor(index) {
        if (index < 0 || index >= this.navStack.length) return;
        this.currentNode = this.navStack[index];
        this.navStack = this.navStack.slice(0, index);
        this.selectedIndex = 0;
        this.showCurrentLevel();
        const tree = LOCATION_TREE[this.currentNode];
        const position = this.currentNode === 'world' ? this.worldOverviewPosition() :
            this.resolveCameraTarget(this.currentNode, tree, tree.focusHeight || 4000000);
        this.animateCameraTo(position, 0.8);
        this.updateOverlay();
    }

    isSantaCruzChild(nodeId) {
        return SANTA_CRUZ_LOCATIONS[nodeId] !== undefined;
    }

    /**
     * Compute the target camera position for a node.
     *
     * For Santa Cruz and its children we position the camera in SC local
     * coordinates — but ONLY when the currently loaded scene is actually the
     * Santa Cruz region. Otherwise we fall back to the globe projection so the
     * camera lands on the matching point of the virtual globe instead of flying
     * into empty space.
     */
    resolveCameraTarget(nodeId, tree, focusHeight) {
        const isSCNode = nodeId === 'santaCruz' || this.isSantaCruzChild(nodeId);
        const cityNode = CITY_NODES[cityOf(this.mathWorld.currentRegion)];
        const nearLocalTerrain = isSCNode && this.mathWorld.currentRegion === 'santaCruz' ||
            !!cityNode && (nodeId === cityNode || LOCATION_TREE[cityNode].children.includes(nodeId));
        const meta = this.getLocationMeta(nodeId);
        const focusLat = tree?.focusLat ?? meta?.lat ?? 0;
        const focusLon = tree?.focusLon ?? meta?.lon ?? 0;
        return this.gpsToGlobePosition(focusLat, focusLon, nearLocalTerrain ? focusHeight : Math.max(focusHeight, 80000));
    }

    /**
     * Show only the markers for the current node's children
     */
    showCurrentLevel() {
        const tree = LOCATION_TREE[this.currentNode];
        const childIds = tree ? tree.children : [];

        // Hide all markers first and clear any stale highlight.
        Object.values(this.markers).forEach(m => {
            m.visible = false;
            m.userData.__highlight = 1.0;
        });

        // Show only children of current node
        for (const childId of childIds) {
            if (this.markers[childId]) {
                this.markers[childId].visible = true;
            }
        }

        this.updateSelectedMarkerHighlight();
        this.updateMapTexture();
    }

    // ==================== CAMERA ====================

    gpsToBasePosition(lat, lon, altitude) {
        const phi = (90 - lat) * (Math.PI / 180);
        const theta = lon * (Math.PI / 180);
        const r = this.radius + altitude;

        const p = new THREE.Vector3();
        p.setFromSphericalCoords(r, phi, theta + Math.PI / 2);

        const scLat = 36.97, scLon = -122.03;
        const rotY = new THREE.Matrix4().makeRotationY((-scLon - 90) * (Math.PI / 180));
        const rotX = new THREE.Matrix4().makeRotationX((scLat - 90) * (Math.PI / 180));

        p.applyMatrix4(rotY);
        p.applyMatrix4(rotX);

        return new THREE.Vector3(p.x, p.y - this.radius, p.z);
    }

    gpsToGlobePosition(lat, lon, altitude) {
        const p = this.gpsToBasePosition(lat, lon, altitude);
        if (this.mapFrame) { this.mapFrame.updateMatrixWorld(true); this.mapFrame.localToWorld(p); }
        return p;
    }

    globeCenter() {
        const p = new THREE.Vector3(0, -this.radius, 0);
        if (this.mapFrame) { this.mapFrame.updateMatrixWorld(true); this.mapFrame.localToWorld(p); }
        return p;
    }

    worldOverviewPosition() {
        return this.globeCenter().add(new THREE.Vector3(0, this.radius + 15000000, 0));
    }

    anchorMapToCurrentLocation() {
        if (!this.mapFrame) return;
        const meta = this.getLocationMeta(this.mathWorld.currentLocationId);
        const origin = this.mathWorld.locationGroup?.position;
        if (!meta || !origin || !Number.isFinite(meta.lat) || !Number.isFinite(meta.lon)) return;
        const point = this.gpsToBasePosition(meta.lat, meta.lon, 0);
        const center = new THREE.Vector3(0, -this.radius, 0);
        const normal = point.clone().sub(center).normalize();
        // First put the local radial direction up, then align geographic north
        // with the game's -Z direction. This works in every region.
        const tilt = new THREE.Quaternion().setFromUnitVectors(normal, new THREE.Vector3(0, 1, 0));
        const northPoint = this.gpsToBasePosition(Math.min(meta.lat + .001, 89.999), meta.lon, 0);
        const north = northPoint.sub(point).applyQuaternion(tilt); north.y = 0; north.normalize();
        const heading = new THREE.Quaternion().setFromUnitVectors(north, new THREE.Vector3(0, 0, -1));
        this.mapFrame.quaternion.copy(heading.multiply(tilt));
        this.mapFrame.position.copy(origin).sub(point.applyQuaternion(this.mapFrame.quaternion));
        this.mapFrame.updateMatrixWorld(true);
    }

    // One cancellable flight at a time. Camera follows a great-circle arc and
    // never takes the chord through the globe.
    animateCameraTo(targetPos, duration = 1) {
        const camera = this.mathWorld.camera;
        const token = ++this.cameraAnimation;
        const center = this.globeCenter();
        const startPos = camera.position.clone();
        const startQuat = camera.quaternion.clone();
        const from = startPos.clone().sub(center), to = targetPos.clone().sub(center);
        const startRadius = from.length(), endRadius = to.length();
        const fromNormal = from.normalize(), toNormal = to.normalize();
        const arc = new THREE.Quaternion().setFromUnitVectors(fromNormal, toNormal);
        const angle = fromNormal.angleTo(toNormal);
        const targetQuat = new THREE.Quaternion();
        const up = new THREE.Vector3(0, 0, -1);
        if (Math.abs(toNormal.dot(up)) > .98) up.set(0, 1, 0);
        targetQuat.setFromRotationMatrix(new THREE.Matrix4().lookAt(targetPos, center, up));
        if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) duration = 0;
        const startTime = performance.now();
        return new Promise(resolve => {
            const animate = () => {
                if (!this.isActive || token !== this.cameraAnimation) { resolve(false); return; }
                const t = duration <= 0 ? 1 : Math.min((performance.now() - startTime) / (duration * 1000), 1);
                const eased = t * t * (3 - 2 * t);
                const turn = new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), arc, eased);
                const normal = fromNormal.clone().applyQuaternion(turn);
                const lift = this.radius * Math.sin(angle / 2) * Math.sin(Math.PI * eased) * .3;
                camera.position.copy(center).addScaledVector(normal, THREE.MathUtils.lerp(startRadius, endRadius, eased) + lift);
                camera.quaternion.slerpQuaternions(startQuat, targetQuat, eased);
                if (t < 1) requestAnimationFrame(animate); else resolve(true);
            };
            animate();
        });
    }

    // Local descent starts above the actual destination, after the coordinate
    // handoff; there is no proxy scene or pre-rendered arrival.
    async descendToPlayer() {
        const camera = this.mathWorld.camera;
        const end = camera.position.clone(), endRotation = camera.quaternion.clone();
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(endRotation);
        forward.y = 0; if (forward.lengthSq() < .001) forward.set(0, 0, -1); forward.normalize();
        const start = end.clone().addScaledVector(forward, -90).add(new THREE.Vector3(0, 180, 0));
        camera.position.copy(start); camera.lookAt(end.clone().addScaledVector(forward, 20));
        const startRotation = camera.quaternion.clone();
        const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const startTime = performance.now();
        await new Promise(resolve => {
            const animate = () => {
                const t = reduce || this.skipLanding ? 1 : Math.min((performance.now() - startTime) / 1900, 1);
                const eased = t * t * (3 - 2 * t);
                camera.position.lerpVectors(start, end, eased);
                camera.quaternion.slerpQuaternions(startRotation, endRotation, eased);
                if (t < 1) requestAnimationFrame(animate); else resolve();
            };
            animate();
        });
    }

    showTravelStatus(name) {
        const layer = document.createElement('div');
        layer.setAttribute('role', 'status'); layer.setAttribute('aria-live', 'polite');
        Object.assign(layer.style, {position:'fixed', inset:'0', zIndex:'1800', pointerEvents:'none',
            background:'rgba(6,15,17,0)', transition:'background 250ms ease', color:'#f4f4e9', fontFamily:'system-ui,sans-serif'});
        const card = document.createElement('div');
        Object.assign(card.style, {position:'absolute', left:'max(24px, env(safe-area-inset-left))', bottom:'max(28px, env(safe-area-inset-bottom))',
            background:'rgba(12,28,27,.92)', border:'1px solid rgba(230,220,175,.25)', borderRadius:'10px', padding:'16px 20px',
            boxShadow:'0 12px 35px rgba(0,0,0,.2)', pointerEvents:'auto', minWidth:'230px'});
        const label = document.createElement('div'); label.textContent = 'TRAVELING TO';
        Object.assign(label.style, {fontSize:'.65rem', letterSpacing:'.16em', color:'#d7c28d', fontWeight:'700'});
        const title = document.createElement('div'); title.textContent = name;
        Object.assign(title.style, {fontSize:'1.05rem', fontWeight:'600', marginTop:'5px'});
        const detail = document.createElement('div'); detail.textContent = 'Flying over the map…';
        Object.assign(detail.style, {fontSize:'.8rem', color:'#d0ddd5', marginTop:'6px'});
        const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Cancel flight';
        Object.assign(button.style, {marginTop:'12px', background:'transparent', color:'#f4f4e9', border:'1px solid #9eb2a4',
            borderRadius:'5px', padding:'7px 12px', cursor:'pointer', font:'inherit', fontSize:'.8rem'});
        button.addEventListener('click', () => this.cancelTravel?.());
        card.append(label,title,detail,button); layer.append(card); document.body.append(layer);
        return { layer, detail, button };
    }

    // ==================== INTERACTION ====================

    onClick(event) {
        if (!this.isActive || this.traveling) return;

        const locId = this.pickMarker(event);
        if (!locId) { this.boostFromMap(event); return; }
        this.mapClicks?.clear();

        // Sync list selection to the clicked marker, then activate it.
        const children = this.getCurrentChildrenIds();
        const idx = children.indexOf(locId);
        if (idx >= 0) this.selectedIndex = idx;
        this.activateChild(locId);
        this.refreshListSelection(false);
    }

    /** Three quick clicks on open map carry the player there, if the place is in the area that is loaded. */
    boostFromMap(event) {
        this.mapClicks ||= new TripleClick();
        const first = this.mapClicks.add({ x: event.clientX, y: event.clientY });
        if (!first) return;
        const spot = this.mapPoint(first.x, first.y), name = this.getLocationMeta(this.mathWorld.currentLocationId)?.name || 'here';
        if (spot && !this.mathWorld.inInterior && this.mathWorld.boost?.reaches(spot.x, spot.z)) {
            this.close();
            this.mathWorld.boost.toMap(spot.x, spot.z);
        } else if (this.hoverHint) this.hoverHint.textContent = `That is too far from ${name} to boost. Choose a marker to travel there.`;
    }

    /** Point of the map under the cursor, in meters east and south of the current place. */
    mapPoint(clientX, clientY) {
        const rect = this.mathWorld.canvas.getBoundingClientRect(), origin = this.mathWorld.locationGroup?.position;
        if (!origin) return null;
        this.mouse.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
        this.raycaster.setFromCamera(this.mouse, this.mathWorld.camera);
        const center = this.globeCenter(), hit = this.raycaster.ray.intersectSphere(new THREE.Sphere(center, center.distanceTo(origin)), new THREE.Vector3());
        if (!hit) return null;
        // Unroll the globe around the place, so distances along the ground stay right.
        const v = hit.sub(center).normalize(), flat = Math.hypot(v.x, v.z), arc = Math.atan2(flat, v.y) * center.distanceTo(origin);
        return flat < 1e-12 ? { x: 0, z: 0 } : { x: v.x / flat * arc, z: v.z / flat * arc };
    }

    onMouseMove(event) {
        if (!this.isActive || this.traveling) return;

        const locId = this.pickMarker(event);

        // Reset marker hover scale for all markers first.
        Object.values(this.markers).forEach(m => {
            m.children.forEach(child => child.scale.setScalar(1));
        });

        if (locId) {
            const marker = this.markers[locId];
            if (marker) marker.children.forEach(child => child.scale.setScalar(1.3));

            const meta = this.getLocationMeta(locId);
            const status = this.childStatus(locId);
            if (this.hoverHint && meta) {
                const statusText = status === 'folder'
                    ? 'Click or press Enter to explore'
                    : status === 'leaf'
                    ? '✓ Click or press Enter to visit'
                    : '🔒 Coming soon';
                this.hoverHint.innerHTML =
                    `<strong>${meta.name}</strong><br>${meta.description || ''}<br><em>${statusText}</em>`;
            }
            this.mathWorld.canvas.style.cursor = status === 'locked' ? 'not-allowed' : 'pointer';

            // Sync keyboard selection with the hovered marker, if it's a child of the current folder.
            const children = this.getCurrentChildrenIds();
            const idx = children.indexOf(locId);
            if (idx >= 0 && idx !== this.selectedIndex) {
                this.selectedIndex = idx;
                this.refreshListSelection(false);
            }
        } else {
            if (this.hoverHint) this.hoverHint.innerHTML = '';
            this.mathWorld.canvas.style.cursor = 'default';
        }
    }

    /**
     * Raycast into marker group and return the hit location id, or null.
     */
    pickMarker(event) {
        const rect = this.mathWorld.canvas.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.mathWorld.camera);
        const active = this.getCurrentChildrenIds()
            .map(id => this.markers[id]).filter(marker => marker && marker.visible);
        const intersects = this.raycaster.intersectObjects(active, true);
        const center = this.globeCenter();
        for (const hit of intersects) {
            let obj = hit.object;
            while (obj.parent && !obj.userData.locationId) obj = obj.parent;
            if (!obj.userData.locationId) continue;
            // Reject pins on the far side of the globe.
            const worldPosition = obj.getWorldPosition(new THREE.Vector3());
            const normal = worldPosition.clone().sub(center).normalize();
            const toCamera = this.mathWorld.camera.position.clone().sub(worldPosition);
            if (normal.dot(toCamera) >= 0) return obj.userData.locationId;
        }
        return null;
    }

    returnToWorld() {
        const id = this.mathWorld.currentLocationId;
        if (id && this.getLocationMeta(id)) this.selectLocation(id);
        else this.close();
    }

    async selectLocation(locationId) {
        if (this.traveling) return;
        const targetId = locationId === 'santaCruz' && locationId !== this.mathWorld.currentLocationId ? 'boardwalk' : locationId;
        const locData = SANTA_CRUZ_LOCATIONS[targetId] || REGIONAL_LOCATIONS[targetId];
        if (!locData || !locData.hasContent) { this.showLockedLocation(locData?.name || locationId); return; }
        this.traveling = true;
        this.travelCancelled = false;
        this.skipLanding = false;
        this.cancelTravel = () => { this.travelCancelled = true; this.cameraAnimation++; };
        const panel = this.overlay?.querySelector('.atlas-panel-rt');
        if (panel) { panel.style.opacity = '0'; panel.style.pointerEvents = 'none'; }
        const status = this.showTravelStatus(locData.name);
        this.mathWorld._travelingTo = targetId; // reopened if the graphics crash on the way
        let committed = false, failure = null;
        try {
            const target = this.gpsToGlobePosition(locData.lat, locData.lon, 80000);
            const arrived = await this.animateCameraTo(target, 1.6);
            if (!arrived || this.travelCancelled) return;
            // Momentarily obscure the discontinuity between geographic Earth
            // coordinates and the destination's local scene coordinates.
            status.detail.textContent = 'Preparing the destination…';
            status.button.disabled = true; status.button.hidden = true;
            this.mathWorld.onTravelProgress = message => { status.detail.textContent = `${message}…`; };
            status.layer.style.background = 'rgba(6,15,17,1)';
            await new Promise(resolve => setTimeout(resolve, 280));
            if (this.travelCancelled) return;
            this.close({ resume: false });
            if (targetId !== this.mathWorld.currentLocationId) {
                await this.mathWorld.teleportTo(targetId, { holdControls: true });
            }
            committed = true;
            this.mathWorld.player.disable(); this.mathWorld.isRunning = false;
            if (this.mathWorld.mobileControls) this.mathWorld.mobileControls.disable();
            status.detail.textContent = 'Descending into the world…';
            status.button.textContent = 'Skip descent'; status.button.disabled = false; status.button.hidden = false;
            this.cancelTravel = () => { this.skipLanding = true; };
            const descent = this.descendToPlayer();
            // Let the first aerial scene frame render under the opaque mask.
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            status.layer.style.background = 'rgba(6,15,17,0)';
            await descent;
            this.mathWorld.isRunning = true; this.mathWorld.player.enable();
            if (this.mathWorld.mobileControls?.isTouch()) this.mathWorld.mobileControls.enable();
            else this.mathWorld.requestPointerLock();
            this.mathWorld.showLocation(locData.name);
        } catch (error) {
            console.error('Atlas travel failed:', error);
            failure = `Could not travel to ${locData.name}. Please try again.`;
            if (!this.isActive) this.open();
        } finally {
            if (panel) { panel.style.opacity = ''; panel.style.pointerEvents = ''; }
            this.mathWorld.onTravelProgress = null; this.mathWorld._travelingTo = null;
            status.layer.remove(); this.traveling = false; this.cancelTravel = null;
            // A cancelled flight returns to the map at its previous level.
            if (!committed && this.isActive) {
                this.updateOverlay();
                if (this.travelCancelled) {
                    const tree = LOCATION_TREE[this.currentNode];
                    const position = this.currentNode === 'world' ? this.worldOverviewPosition() :
                        this.resolveCameraTarget(this.currentNode, tree, tree?.focusHeight || 4000000);
                    this.animateCameraTo(position, .8);
                }
                if (failure && this.hoverHint) {
                    this.hoverHint.textContent = failure;
                    this.hoverHint.classList.add('atlas-travel-error');
                }
            }
        }
    }

    showLockedLocation(name) {
        if (this.hoverHint) {
            this.hoverHint.innerHTML = `<div class="locked-alert">🔒 <strong>${name}</strong> is currently locked.</div>`;
            this.hoverHint.style.color = '#FF5555';
            setTimeout(() => {
                if (this.hoverHint) {
                    this.hoverHint.style.color = '';
                }
            }, 1000);
        }
    }

    // ==================== UI ====================

    showOverlay() {
        this.overlay.classList.remove('hidden');
        this.updateOverlay();
    }

    updateOverlay() {
        const nameFor = (id) => this.getLocationMeta(id)?.name || (id === 'world' ? 'Earth' : id);
        const escape = (value) => String(value).replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[c]);
        const childIds = this.getCurrentChildrenIds();
        this.clampSelectedIndex();
        const STATUS_ICON = { folder: '▸', leaf: '✦', locked: '·' };
        const STATUS_LABEL = { folder: 'Explore', leaf: 'Visit', locked: 'Coming soon' };
        const listHTML = childIds.length === 0
            ? '<li class="atlas-list-empty">Nothing to explore here yet.</li>'
            : childIds.map((id, i) => {
                const status = this.childStatus(id);
                const sel = i === this.selectedIndex ? ' selected' : '';
                const label = escape(nameFor(id));
                return `<li><button type="button" class="atlas-list-item ${status}${sel}" data-loc-id="${escape(id)}" data-index="${i}" ${status === 'locked' ? 'aria-disabled="true"' : ''}>` +
                    `<span class="atlas-list-icon ${status}" aria-hidden="true">${STATUS_ICON[status]}</span>` +
                    `<span class="atlas-list-name">${label}</span>` +
                    `<span class="atlas-list-badge ${status}">${STATUS_LABEL[status]}</span></button></li>`;
            }).join('');
        const breadcrumbs = this.navStack.map((id, i) =>
            `<button type="button" class="atlas-crumb" data-ancestor="${i}">${escape(nameFor(id))}</button>`
        ).join('<span aria-hidden="true"> / </span>');
        // List only directly visitable leaves. Folders with content (e.g.
        // Santa Cruz) are intentionally excluded to avoid duplicate aliases.
        const destinations = Object.entries({ ...REGIONAL_LOCATIONS, ...SANTA_CRUZ_LOCATIONS })
            .filter(([id, meta]) => meta.hasContent && this.childStatus(id) === 'leaf')
            .sort((a, b) => a[1].name.localeCompare(b[1].name));
        const destinationsHTML = destinations.map(([id, meta]) =>
            `<li><button type="button" class="atlas-destination" data-destination="${escape(id)}" data-search="${escape(`${meta.name} ${meta.description || ''}`.toLowerCase())}">` +
            `<span>${escape(meta.name)}</span><span aria-hidden="true">↗</span></button></li>`
        ).join('');
        const hadFocus = this.overlay.contains(document.activeElement);
        this.overlay.innerHTML = `
            <section class="atlas-panel-rt" aria-label="Atlas navigation">
                <div class="atlas-toolbar"><span class="atlas-eyebrow">Atlas</span>
                    <button type="button" class="atlas-close-action" aria-label="Close atlas">Close <span aria-hidden="true">×</span></button>
                </div>
                <nav class="atlas-breadcrumbs" aria-label="Location path">${breadcrumbs}</nav>
                <div class="atlas-heading"><h2 class="atlas-current" tabindex="-1">${escape(nameFor(this.currentNode))}</h2>
                    <button type="button" class="atlas-back-action">${this.navStack.length ? '← Back' : '← Close'}</button></div>
                <ul class="atlas-list">${listHTML}</ul>
                <details class="atlas-destinations" open>
                    <summary>Places to visit <span>${destinations.length}</span></summary>
                    <label class="atlas-search-label" for="atlas-search">Find a place</label>
                    <input id="atlas-search" class="atlas-search" type="search" placeholder="Search destinations" autocomplete="off">
                    <ul class="atlas-destination-list">${destinationsHTML}</ul>
                    <p class="atlas-no-results" hidden>No matching places.</p>
                </details>
                <div class="atlas-legend"><span><kbd>↑</kbd><kbd>↓</kbd> Select</span>
                    <span><kbd>↵</kbd> Go</span><span><kbd>Esc</kbd> Back</span></div>
            </section>
            <div class="atlas-location-hint" id="atlas-hover-hint" aria-live="polite"></div>`;
        this.hoverHint = document.getElementById('atlas-hover-hint');
        this.overlay.querySelector('.atlas-close-action').addEventListener('click', () => this.returnToWorld());
        this.overlay.querySelector('.atlas-back-action').addEventListener('click', () => this.goBack());
        this.overlay.querySelectorAll('.atlas-crumb').forEach(button =>
            button.addEventListener('click', () => this.navigateToAncestor(Number(button.dataset.ancestor))));
        this.overlay.querySelectorAll('.atlas-list-item').forEach(button => {
            const index = Number(button.dataset.index);
            const id = button.dataset.locId;
            button.addEventListener('click', () => {
                this.selectedIndex = index;
                this.activateChild(id);
                this.refreshListSelection(false);
            });
            button.addEventListener('focus', () => {
                this.selectedIndex = index;
                this.refreshListSelection(false);
            });
            button.addEventListener('mouseenter', () => {
                if (this.selectedIndex !== index) {
                    this.selectedIndex = index;
                    this.refreshListSelection(false);
                }
            });
        });
        this.overlay.querySelectorAll('.atlas-destination').forEach(button =>
            button.addEventListener('click', () => this.selectLocation(button.dataset.destination)));
        this.overlay.querySelector('.atlas-search').addEventListener('input', event => {
            const query = event.target.value.trim().toLowerCase();
            let count = 0;
            this.overlay.querySelectorAll('.atlas-destination').forEach(button => {
                const match = button.dataset.search.includes(query);
                button.parentElement.hidden = !match;
                if (match) count++;
            });
            this.overlay.querySelector('.atlas-no-results').hidden = count !== 0;
        });
        if (hadFocus) this.overlay.querySelector('.atlas-current').focus({ preventScroll: true });
    }

    /**
     * Update selected-class without rebuilding the whole list.
     * Optionally scrolls the selected row into view (for keyboard nav).
     */
    refreshListSelection(scrollIntoView = false) {
        if (!this.overlay) return;
        const items = this.overlay.querySelectorAll('.atlas-list-item');
        items.forEach((li, i) => {
            li.classList.toggle('selected', i === this.selectedIndex);
        });
        if (scrollIntoView) {
            const el = items[this.selectedIndex];
            if (el && typeof el.scrollIntoView === 'function') {
                el.scrollIntoView({ block: 'nearest' });
            }
        }
        this.updateSelectedMarkerHighlight();
    }

    /**
     * Visually emphasize the 3D marker that matches the keyboard-selected child.
     */
    updateSelectedMarkerHighlight() {
        const children = this.getCurrentChildrenIds();
        const selectedId = children[this.selectedIndex];
        children.forEach(id => {
            const marker = this.markers[id];
            if (!marker) return;
            const emphasis = id === selectedId ? 1.35 : 1.0;
            marker.userData.__highlight = emphasis;
        });
    }

    flashLocked(id) {
        if (!this.overlay) return;
        const item = this.overlay.querySelector(`.atlas-list-item[data-loc-id="${id}"]`);
        if (item) {
            item.classList.remove('flash-locked');
            void item.offsetWidth;      // restart the animation
            item.classList.add('flash-locked');
        }
        if (this.hoverHint) {
            const meta = this.getLocationMeta(id);
            const name = meta ? meta.name : id;
            this.hoverHint.innerHTML = `<div class="locked-alert">🔒 <strong>${name}</strong> isn't available yet.</div>`;
            clearTimeout(this._lockedClearTimer);
            this._lockedClearTimer = setTimeout(() => {
                if (this.hoverHint) this.hoverHint.innerHTML = '';
            }, 1500);
        }
    }

    hideOverlay() {
        this.overlay.classList.add('hidden');
    }

    // ==================== ANIMATION LOOP ====================

    update(delta) {
        if (!this.isActive) return;

        const globeCenter = this.globeCenter();
        const cameraHeight = Math.max(1, this.mathWorld.camera.position.distanceTo(globeCenter) - this.radius);
        const time = performance.now() * 0.001;
        const terrain = this.mathWorld.terrain;

        // Restore source visibility before the per-frame fade below. At globe
        // height all region geometry is hidden after the fade: its tangent-plane
        // water would otherwise sit above and obscure the curved earth.
        if (cameraHeight < 50000) {
            for (const state of this.savedTerrainState || []) state.object.visible = state.visible;
        }

        // ===== SMOOTH MULTI-SCALE CROSSFADE =====
        // The key insight: overlap the fade-out of terrain with the fade-in of the globe
        // so there is always something visible at every altitude.
        //
        // Altitude stages (heights in meters):
        //   0 - 5,000:        Terrain fully visible, globe hidden
        //   5,000 - 20,000:   Terrain starts fading out, globe starts fading in (overlap zone)
        //   20,000 - 100,000: Terrain mostly gone, globe mostly visible
        //   100,000+:         Only globe, transition to space

        // --- Globe fade-in ---
        if (this.globe) {
            const globeStartHeight = 5000;     // Globe begins appearing
            const globeFullHeight = 80000;     // Globe fully opaque

            const shouldBeVisible = cameraHeight >= globeStartHeight * 0.8;
            if (this.globe.visible !== shouldBeVisible) {
                this.globe.visible = shouldBeVisible;
            }

            if (this.globe.visible) {
                // Smooth ease-in for globe opacity
                const t = THREE.MathUtils.clamp(
                    (cameraHeight - globeStartHeight) / (globeFullHeight - globeStartHeight),
                    0.0, 1.0
                );
                // Smooth cubic ease-in
                const eased = t * t * (3 - 2 * t);
                this.globe.material.opacity = eased * 0.95;
            }
        }

        // --- Terrain fade-out ---
        // Terrain fades out as globe fades in, starting a bit later so there's overlap
        if (terrain) {
            const terrainFadeStart = 8000;      // Begin fading terrain
            const terrainFadeEnd = 120000;      // Terrain fully invisible
            const terrainT = THREE.MathUtils.clamp(
                (cameraHeight - terrainFadeStart) / (terrainFadeEnd - terrainFadeStart),
                0.0, 1.0
            );
            // Smooth ease-out
            const terrainFade = 1 - terrainT * terrainT * (3 - 2 * terrainT);

            if (terrain.terrainMesh) {
                terrain.terrainMesh.material.opacity = terrainFade;
                terrain.terrainMesh.visible = terrainFade > 0.01;
            }
            if (terrain.shorelineMesh) {
                terrain.shorelineMesh.material.opacity = terrainFade;
                terrain.shorelineMesh.visible = terrainFade > 0.01;
            }
            if (terrain.oceanMesh) {
                terrain.oceanMesh.material.opacity = terrainFade * 0.8; // base ocean opacity was 0.8
                terrain.oceanMesh.visible = terrainFade > 0.01;
            }
            if (terrain.coastlineFoam) {
                terrain.coastlineFoam.material.opacity = terrainFade * 0.4;
                terrain.coastlineFoam.visible = terrainFade > 0.01;
            }

            // Fade out sky dome so it doesn't interfere with space
            if (terrain.skyMesh) {
                const skyFadeStart = 20000;
                const skyFadeEnd = 150000;
                const skyT = THREE.MathUtils.clamp(
                    (cameraHeight - skyFadeStart) / (skyFadeEnd - skyFadeStart),
                    0.0, 1.0
                );
                terrain.skyMesh.visible = skyT < 0.99;
                if (terrain.skyMesh.material.uniforms) {
                    // Can't directly set opacity on ShaderMaterial, so just hide it
                }
            }

            // Also fade location-specific content (buildings, etc.)
            if (this.mathWorld.locationGroup) {
                const locFadeStart = 3000;
                const locFadeEnd = 20000;
                const locT = THREE.MathUtils.clamp(
                    (cameraHeight - locFadeStart) / (locFadeEnd - locFadeStart),
                    0.0, 1.0
                );
                this.mathWorld.locationGroup.visible = this.savedLocationVisible !== false && locT < 0.99;
            }
        }

        if (cameraHeight >= 50000) {
            for (const state of this.savedTerrainState || []) state.object.visible = false;
        }

        // --- Sky / space transition ---
        // Start transitioning at 50km, fully space at 1000km
        const spaceFactor = THREE.MathUtils.clamp((cameraHeight - 50000) / 950000, 0, 1);
        const spaceEased = spaceFactor * spaceFactor * (3 - 2 * spaceFactor);
        const skyColor = new THREE.Color(0xAAD4E6).lerp(new THREE.Color(0x010208), spaceEased);
        this.mathWorld.scene.background.copy(skyColor);
        if (this.mathWorld.scene.fog) this.mathWorld.scene.fog.color.copy(skyColor);

        // Boost ambient light in space so globe is visible
        const ambient = this.mathWorld.scene.children.find(c => c.isAmbientLight);
        if (ambient) {
            ambient.intensity = 0.5 + spaceEased * 2.0;
        }

        // Scale fog with altitude so we don't get gray wash at intermediate heights
        if (this.mathWorld.scene.fog) {
            this.mathWorld.scene.fog.near = cameraHeight * 2;
            this.mathWorld.scene.fog.far = cameraHeight * 10;
        }

        // Scale and animate visible markers
        // Pins shrink on the closest maps, so that they do not cover the places beside them.
        const altitudeScale = (1.0 + THREE.MathUtils.clamp(cameraHeight / 20000, 0, 2000)) * THREE.MathUtils.clamp(cameraHeight / 9000, .1, 1);

        Object.values(this.markers).forEach((marker, i) => {
            if (!marker.visible) return;

            const highlight = marker.userData.__highlight || 1.0;
            marker.scale.setScalar(altitudeScale * highlight);

            // Animate marker visuals
            const pin = marker.children[0];
            const sphere = marker.children[1];
            const ring = marker.children[2];

            const selectedBoost = highlight > 1.01 ? 0.35 : 0;

            if (pin) {
                pin.material.emissiveIntensity = 0.5 + Math.sin(time * 2 + i) * 0.15 + selectedBoost;
            }
            if (sphere) {
                sphere.material.emissiveIntensity = 0.8 + Math.cos(time * 2.5 + i) * 0.15 + selectedBoost;
            }
            if (ring) {
                const basePulse = 1.3 + Math.sin(time * 2 + i) * 0.2;
                ring.scale.setScalar(highlight > 1.01 ? basePulse * 1.2 : basePulse);
                ring.material.opacity = 0.5 + Math.sin(time * 3 + i) * 0.2 + selectedBoost;
            }
        });
    }
}
