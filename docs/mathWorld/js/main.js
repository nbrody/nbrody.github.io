/**
 * Math World - Main Entry Point
 * Destination loading, travel and the game loop.
 */

import * as THREE from 'three';
import { takeRecovery, watchGraphics } from './graphicsRecovery.js';
import {
    SantaCruzTerrain,
    gpsToLocal as scGpsToLocal,
    getElevation as scGetElevation
} from './santaCruz/santaCruz.js';
import {
    BayAreaTerrain,
    gpsToLocal as baGpsToLocal,
    getElevation as baGetElevation
} from './bayArea/bayArea.js';
import {
    SantaBarbaraTerrain,
    gpsToLocal as sbGpsToLocal,
    getElevation as sbGetElevation
} from './santaBarbara/index.js';
import {
    LABasinTerrain,
    gpsToLocal as laGpsToLocal,
    getElevation as laGetElevation
} from './laBasin/index.js';
import {
    SedonaTerrain,
    gpsToLocal as sedonaGpsToLocal,
    getElevation as sedonaGetElevation
} from './sedona/index.js';
import { VegasTerrain, gpsToLocal as vegasGpsToLocal, getElevation as vegasGetElevation } from './vegas/index.js';
import { MontrealTerrain, gpsToLocal as montrealGpsToLocal, getElevation as montrealGetElevation } from './montreal/index.js';
import { ChicagoTerrain, gpsToLocal as chicagoGpsToLocal, getElevation as chicagoGetElevation } from './chicago/index.js';
import { LagunaTerrain, gpsToLocal as lagunaGpsToLocal, getElevation as lagunaGetElevation } from './laguna/index.js';
import { BarbudaTerrain, gpsToLocal as barbudaGpsToLocal, getElevation as barbudaGetElevation } from './barbuda/index.js';
import { ChillicotheTerrain, gpsToLocal as chillicotheGpsToLocal, getElevation as chillicotheGetElevation } from './chillicothe/index.js';
import { WindsorTerrain, gpsToLocal as riverGpsToLocal, getElevation as riverGetElevation } from './windsor/index.js';
import { SantaMonicaTerrain, gpsToLocal as monicaGpsToLocal, getElevation as monicaGetElevation } from './santaMonica/index.js';
import { MalibuTerrain, gpsToLocal as malibuGpsToLocal, getElevation as malibuGetElevation } from './malibu/index.js';
import { BoiseTerrain, gpsToLocal as boiseGpsToLocal, getElevation as boiseGetElevation } from './boise/index.js';
import { SingaporeTerrain, gpsToLocal as singaporeGpsToLocal, getElevation as singaporeGetElevation } from './singapore/index.js';
import { Player } from './player.js';
import { Boost } from './boost.js';
import { Atlas } from './atlas.js';
import { MobileControls } from './mobileControls.js';
import { INTERIORS } from './interiors/index.js';
import { destinationFor } from './destinations.js';
import { cityLabel, cityOf, createCity } from './cities/index.js';
import { VRMode } from './vr/vrMode.js';

// Per-region atmosphere: distance fog tuned to each region's sky-dome
// horizon color, so distant terrain fades into the sky instead of
// popping against it. Far distances stay inside each dome's radius.
const REGION_FOG = {
    santaCruz: { color: 0xAAD4E6, near: 4000, far: 42000 },
    bayArea: { color: 0xB0C8D8, near: 5000, far: 48000 },
    santaBarbara: { color: 0xA8D8EA, near: 4000, far: 45000 },
    laBasin: { color: 0xC2B9A0, near: 3000, far: 38000 }, // smog haze
    montreal: { color: 0xc6dce6, near: 2000, far: 16000 },
    chicago: { color: 0xb9d8e7, near: 2500, far: 17000 },
    laguna: { color: 0xb6dbe5, near: 2500, far: 18000 },
    barbuda: { color: 0xe8c8a9, near: 2500, far: 26000 },
    chillicothe: { color: 0xc6dfe7, near: 2000, far: 10000 },
    russianRiver: { color: 0xbdd8db, near: 1800, far: 12000 },
    santaMonica: { color: 0xb9dce8, near: 2500, far: 16000 },
    malibu: { color: 0xc6d9de, near: 2500, far: 16000 },
    boise: { color: 0xc5dce7, near: 2200, far: 12000 },
    singapore: { color: 0xc4dfdf, near: 1800, far: 9000 },
    vegas: { color: 0x293041, near: 1600, far: 9000 },
    sedona: { color: 0xD9A97C, near: 4000, far: 40000 }  // desert dust
};

const REGION_COORDS = {
    santaCruz: { gpsToLocal: scGpsToLocal, getElevation: scGetElevation },
    bayArea: { gpsToLocal: baGpsToLocal, getElevation: baGetElevation },
    santaBarbara: { gpsToLocal: sbGpsToLocal, getElevation: sbGetElevation },
    laBasin: { gpsToLocal: laGpsToLocal, getElevation: laGetElevation },
    sedona: { gpsToLocal: sedonaGpsToLocal, getElevation: sedonaGetElevation },
    vegas: { gpsToLocal: vegasGpsToLocal, getElevation: vegasGetElevation },
    montreal: { gpsToLocal: montrealGpsToLocal, getElevation: montrealGetElevation },
    chicago: { gpsToLocal: chicagoGpsToLocal, getElevation: chicagoGetElevation },
    laguna: { gpsToLocal: lagunaGpsToLocal, getElevation: lagunaGetElevation },
    barbuda: { gpsToLocal: barbudaGpsToLocal, getElevation: barbudaGetElevation },
    chillicothe: { gpsToLocal: chillicotheGpsToLocal, getElevation: chillicotheGetElevation },
    russianRiver: { gpsToLocal: riverGpsToLocal, getElevation: riverGetElevation },
    santaMonica: { gpsToLocal: monicaGpsToLocal, getElevation: monicaGetElevation },
    malibu: { gpsToLocal: malibuGpsToLocal, getElevation: malibuGetElevation },
    boise: { gpsToLocal: boiseGpsToLocal, getElevation: boiseGetElevation },
    singapore: { gpsToLocal: singaporeGpsToLocal, getElevation: singaporeGetElevation }
};

/** Is a VR headset connected? Answers within a moment, so ordinary browsers do not wait. */
const headsetReady = () => Promise.race([Promise.resolve(window.isSecureContext && navigator.xr?.isSessionSupported('immersive-vr')).catch(() => false), new Promise(resolve => setTimeout(resolve, 600, false))]);

class MathWorld {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;

        this.terrain = null;
        this.currentRegion = null;
        this.player = null;
        this.atlas = null;
        this.mobileControls = null;

        // Location management
        this.currentLocationId = null;
        this.currentLocation = null;
        this.locationGroup = null;
        this.locationContent = null;

        this.isRunning = false;
        this.clock = new THREE.Clock();

        // 'aerial' means the start screen is active; 'ready' means play.
        this.introPhase = 'aerial';

        // DOM Elements
        this.canvas = document.getElementById('game-canvas');
        this.loadingScreen = document.getElementById('loading-screen');
        this.startScreen = document.getElementById('start-screen');
        this.startButton = document.getElementById('start-button');
        this.startVrButton = document.getElementById('start-vr');
        this.startStatus = document.getElementById('start-status');
        this.pauseVrButton = document.getElementById('pause-vr');
        this.vrStatus = document.getElementById('vr-status');
        this.pauseVrStatus = document.getElementById('pause-vr-status');
        this.vrSupported = false;
        this._enteringVR = false;
        this.uiOverlay = document.getElementById('ui-overlay');
        this.controlsHint = document.getElementById('controls-hint');
        this.locationIndicator = document.getElementById('location-indicator');
        this.clickToLook = document.getElementById('click-to-look');

        // Info card (landmark details on E)
        this.infoCard = document.getElementById('info-card');
        this.infoCardType = document.getElementById('info-card-type');
        this.infoCardTitle = document.getElementById('info-card-title');
        this.infoCardBody = document.getElementById('info-card-body');
        this._infoCardTarget = null;

        // HUD + pause menu
        this.hud = document.getElementById('hud');
        this.compassDial = document.getElementById('compass-dial');
        this.compassHeading = document.getElementById('compass-heading');
        this.altValue = document.getElementById('alt-value');
        this.streetName = document.getElementById('street-name');
        this.mapCredit = document.getElementById('map-credit');
        this.speedIndicator = document.getElementById('speed-indicator');
        this.speedValue = document.getElementById('speed-value');
        this.speedBarFill = document.getElementById('speed-bar-fill');
        this.fpsCounter = document.getElementById('fps-counter');
        this.pauseMenu = document.getElementById('pause-menu');

        // FPS tracking
        this.fpsVisible = false;
        this.fpsFrameCount = 0;
        this.fpsElapsed = 0;
        this.fpsLastValue = 60;

        // Pause state
        this.isPaused = false;

        // Cached direction vector to avoid allocations in the hot path
        this._fwd = new THREE.Vector3();
        this._eye = new THREE.Vector3();

        this.init();
    }

    async init() {
        try {
            // After a graphics crash, reopen the place the player was in.
            const recovery = takeRecovery();
            this.lite = recovery.lite;
            // Headsets start in the lighter version of the campus, the only place that has a VR mode.
            let first = await headsetReady() ? 'ucscCampus' : 'mchenryLibrary';
            if (recovery.id) try { destinationFor(recovery.id); first = recovery.id; } catch { /* no longer a destination */ }
            this._travelingTo = first;

            this.setupRenderer();
            this.setupScene();
            this.setupCamera();

            const { spawn, location } = destinationFor(first);
            await this.setLoadingStatus(recovery.id ? `Reopening ${location.name}…` : 'Preparing McHenry Library and the Santa Cruz landscape…');
            const loadingStatus = document.getElementById('loading-status');
            this.onTravelProgress = message => { if (message && loadingStatus) loadingStatus.textContent = `${message}…`; };
            await this.loadLocation(first);
            this.onTravelProgress = null;
            this._travelingTo = null;
            if (recovery.id) this.startStatus.textContent = `${location.name}. The graphics were interrupted, so this visit uses lighter ones.`;
            const ground = (this.locationContent.arrivalHeight || this.locationContent.getTerrainHeight).call(this.locationContent, spawn.x, spawn.z);
            const yaw = spawn.yaw || 0;
            this.camera.position.set(this.locationGroup.position.x + spawn.x,
                this.locationGroup.position.y + ground + 1.7, this.locationGroup.position.z + spawn.z);
            this.camera.lookAt(this.camera.position.x - Math.sin(yaw) * 40, this.camera.position.y, this.camera.position.z - Math.cos(yaw) * 40);
            await this.setLoadingStatus('Getting your controls ready…');

            // Create player (initially disabled)
            this.player = new Player(this.camera, this.canvas, this, null);

            this.atlas = new Atlas(this);
            this.boost = new Boost(this);

            // Create Mobile Controls
            this.mobileControls = new MobileControls(this.player, this);
            this.player.setMobileControls(this.mobileControls);

            this.vr = new VRMode(this, {
                onStart: () => this.onVRStart(),
                onEnd: () => this.onVREnd()
            });

            this.setupEventListeners();
            this.detectVRSupport();
            this.loadingScreen.classList.add('hidden');
            // Three.js owns the frame loop so it follows the headset's XR clock
            // while continuing to render normally on desktop and mobile.
            this.renderer.setAnimationLoop((time, frame) => this.animate(time, frame));
        } catch (e) {
            window.mathWorldBootError(e);
        }
    }

    async setLoadingStatus(message) {
        const status = document.getElementById('loading-status');
        if (status) status.textContent = message;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }

    // Each region owns its own terrain and coordinate system.
    createRegion(region) {
        if (cityOf(region)) return createCity(region, this.scene, this.renderer, this.lite);
        const constructors = {
            santaCruz: SantaCruzTerrain,
            bayArea: BayAreaTerrain,
            santaBarbara: SantaBarbaraTerrain,
            laBasin: LABasinTerrain,
            sedona: SedonaTerrain,
            vegas: VegasTerrain,
            montreal: MontrealTerrain,
            chicago: ChicagoTerrain,
            laguna: LagunaTerrain,
            barbuda: BarbudaTerrain,
            chillicothe: ChillicotheTerrain,
            russianRiver: WindsorTerrain,
            santaMonica: SantaMonicaTerrain,
            malibu: MalibuTerrain,
            boise: BoiseTerrain,
            singapore: SingaporeTerrain
        };
        const Terrain = constructors[region];
        if (!Terrain) throw new Error(`Unknown region: ${region}`);
        return new Terrain(this.scene);
    }

    _applyRegionAtmosphere(region) {
        const f = (cityOf(region) && this.terrain?.atmosphere) || REGION_FOG[region] || REGION_FOG.santaCruz;
        this._regionFog = new THREE.Fog(f.color, f.near, f.far);
        this.scene.fog = this._regionFog;
        this.scene.background = new THREE.Color(f.color);
    }

    async loadLocation(locationId) {
        const { location: locData, region: targetRegion, Content, datumElevation } = destinationFor(locationId);

        // Prepare the destination before releasing the old scene, so failed travel
        // can leave the player in a usable location.
        const changedRegion = this.currentRegion !== targetRegion || !this.terrain;
        const terrain = changedRegion ? await this.createRegion(targetRegion) : this.terrain;
        const group = new THREE.Group();
        let content = null;
        try {
            if (changedRegion) await terrain.generate(message => this.onTravelProgress?.(message));
            const coords = REGION_COORDS[targetRegion] || terrain;
            const local = coords.gpsToLocal(locData.lat, locData.lon);
            const elevation = datumElevation ?? coords.getElevation(locData.lat, locData.lon);
            group.position.set(local.x, elevation, local.z);
            this.scene.add(group);
            const localTerrainFn = (x, z) =>
                terrain.getElevationAtLocal(group.position.x + x, group.position.z + z) - group.position.y;
            content = Content ? new Content(group, localTerrainFn, terrain) : null;
            if (content && content.generate) await content.generate();
            // Cities stream in detail; have the arrival point complete before it is seen.
            if (terrain.isCity) { this.onTravelProgress?.('Painting the streets'); await terrain.settle(local.x, local.z); }
        } catch (error) {
            if (content && content.dispose) content.dispose();
            this.scene.remove(group);
            this._disposeGroup(group);
            if (changedRegion && terrain.dispose) terrain.dispose();
            throw error;
        }

        if (this.locationContent && this.locationContent.dispose) this.locationContent.dispose();
        if (this.locationGroup) {
            this.scene.remove(this.locationGroup);
            this._disposeGroup(this.locationGroup);
        }
        if (changedRegion && this.terrain && this.terrain.dispose) this.terrain.dispose();
        this.terrain = terrain;
        this.currentRegion = targetRegion;
        this.locationGroup = group;
        this.locationContent = content;
        if (terrain.isCity) terrain.setVisible(true);
        // Regional ground remains visible beyond the local detail tile, while
        // its overlapping mesh is faded beneath the committed destination.
        if (typeof terrain.setDetailMask === 'function') {
            const halfSize = content?.worldSize / 2;
            terrain.setDetailMask(Number.isFinite(halfSize) && halfSize > 0
                ? { x: group.position.x, z: group.position.z, halfSize, blend: Math.min(120, halfSize / 2) }
                : null);
        }
        this.currentLocationId = locationId;
        this.currentLocation = locData;
        this._applyRegionAtmosphere(targetRegion);
        this.applyQualityBudget();

        console.log(`Loaded location: ${locData.name}`);
    }

    setupRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: !this.lite,
            alpha: false,
            logarithmicDepthBuffer: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        const touchDevice = matchMedia('(pointer: coarse)').matches;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.lite ? 1 : touchDevice ? 1.25 : 2));
        watchGraphics(this.canvas, {
            place: () => this._travelingTo || this.currentLocationId || 'mchenryLibrary',
            onCrash: () => this.showGraphicsMessage('The graphics were interrupted. Reopening this place…'),
            onGiveUp: () => this.showGraphicsMessage('The graphics keep stopping. Close other heavy tabs or apps, then try again.', true)
        });
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.xr.enabled = true;
        // Applied to immersive framebuffers only; desktop resolution is unchanged.
        this.renderer.xr.setFramebufferScaleFactor(0.85);
    }

    showGraphicsMessage(message, retry = false) {
        this.renderer?.setAnimationLoop(null);
        this.isRunning = false;
        this.player?.disable();
        document.exitPointerLock?.();
        document.getElementById('loading-status').textContent = message;
        document.getElementById('loading-retry').classList.toggle('hidden', !retry);
        this.loadingScreen.style.zIndex = 2000; // above the travel card
        this.loadingScreen.classList.remove('hidden');
    }

    applyQualityBudget() {
        if (!this.lite && !matchMedia('(pointer: coarse)').matches) return;
        this.scene.traverse(object => {
            if (!object.isLight || !object.shadow || !object.castShadow) return;
            const size = object.shadow.mapSize;
            if (size.width > 1024 || size.height > 1024) {
                size.set(1024, 1024);
                if (object.shadow.map) {
                    object.shadow.map.dispose();
                    object.shadow.map = null;
                }
            }
        });
    }

    setupScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xAAD4E6);
        // Region-tinted distance fog; swapped by _applyRegionAtmosphere.
        this._regionFog = new THREE.Fog(0xAAD4E6, 4000, 42000);
        this.scene.fog = this._regionFog;
    }

    setupCamera() {
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,  // Near clipping
            100000000 // Increased far clipping for high-altitude Atlas views
        );
    }

    setupEventListeners() {
        this.startButton.addEventListener('click', () => this.beginZoom());
        this.startVrButton.addEventListener('click', () => this.enterVR());
        this.pauseVrButton.addEventListener('click', () => this.enterVR());
        window.addEventListener('resize', () => this.onResize());
        document.addEventListener('pointerlockchange', () => this.onPointerLockChange());
        document.addEventListener('keydown', (e) => this.onKeyDown(e));

        // Click on canvas to request pointer lock (for mouse look).
        // If paused, resume instead so a stray click doesn't bypass the menu.
        this.canvas.addEventListener('click', (e) => {
            if (this.isPaused) {
                this.resume();
            } else if (!this.player.dragged) {
                // Three quick clicks in the air carry the player to the spot (boost.js).
                this.boost.click(e.clientX, e.clientY, document.pointerLockElement === this.canvas);
                this.requestPointerLock();
            }
        });

        // Pause menu buttons
        const resumeBtn = document.getElementById('pause-resume');
        const atlasBtn = document.getElementById('pause-atlas');
        const helpBtn = document.getElementById('pause-help');
        if (resumeBtn) resumeBtn.addEventListener('click', () => this.resume());
        if (atlasBtn) atlasBtn.addEventListener('click', () => {
            this.resume(false);
            this.atlas.open();
        });
        if (helpBtn) helpBtn.addEventListener('click', () => {
            this.controlsHint.classList.toggle('hidden');
        });
    }

    requestPointerLock() {
        if (!this._enteringVR && !this.vr?.active && this.introPhase === 'ready' && !document.pointerLockElement && !this.atlas.isActive) {
            // Older browsers return nothing here. Without the lock, dragging still turns the camera.
            this.canvas.requestPointerLock?.()?.catch?.(err => {
                if (['SecurityError', 'NotSupportedError', 'WrongDocumentError'].includes(err?.name)) this._noPointerLock = true;
                console.log('Pointer lock request failed:', err);
            });
        }
    }

    async beginZoom() {
        if (this.introPhase !== 'aerial') return;
        this.introPhase = 'loading';
        this.startButton.disabled = true;
        this.startScreen.classList.add('hidden');
        this.beginPlay();
        this.showLocation(['mchenryLibrary', 'ucscCampus'].includes(this.currentLocationId) ? 'McHenry Library · UC Santa Cruz' : this.currentLocation.name);
    }

    showLocation(name) {
        const locationName = document.getElementById('location-name');
        if (locationName) locationName.textContent = name;
        this.locationIndicator.classList.add('visible');
        setTimeout(() => this.locationIndicator.classList.remove('visible'), 4000);
    }

    beginPlay({ requestLock = true } = {}) {
        this.introPhase = 'ready';

        // Enable player controls
        this.isRunning = true;
        this.uiOverlay.classList.add('active');
        this.player.setLocationGroup(this.locationGroup);

        // Sync player orientation from where the camera ended up during zoom
        // This prevents the jarring camera flip
        this.player.syncOrientationFromCamera();
        this.player.setTerrainFunction((x, z) => {
            if (this.locationContent && typeof this.locationContent.getTerrainHeight === 'function') {
                return this.locationContent.getTerrainHeight(x, z);
            }
            return this.terrain.getElevationAtLocal(this.locationGroup.position.x + x, this.locationGroup.position.z + z) - this.locationGroup.position.y;
        });
        const { spawn } = destinationFor(this.currentLocationId);
        this.player.placeOnTerrain(spawn.x, spawn.z, true);
        this.player.enable();

        // Enable mobile controls if on touch device
        if (requestLock && this.mobileControls && this.mobileControls.isTouch()) {
            this.mobileControls.enable();
        }

        console.log(`Player controls enabled at ${this.currentLocation.name}.`);

        // Request pointer lock for mouse look (desktop only)
        if (requestLock && (!this.mobileControls || !this.mobileControls.isTouch())) {
            this.requestPointerLock();
        }
    }

    async detectVRSupport() {
        try {
            this.vrSupported = !!(window.isSecureContext && navigator.xr &&
                await navigator.xr.isSessionSupported('immersive-vr'));
        } catch (_) {
            this.vrSupported = false;
        }
        this.startVrButton.classList.toggle('hidden', !this.vrSupported || this.currentLocationId !== 'ucscCampus');
        this.updateVRMenu();
        if (!this.vrSupported) this.vrStatus.textContent =
            'For VR, open MathWorld over HTTPS or localhost in a compatible headset browser.';
    }

    updateVRMenu() {
        const available = this.vrSupported && this.currentLocationId === 'ucscCampus' && !this.inInterior;
        this.pauseVrButton.classList.toggle('hidden', !available);
    }

    // Keep requestSession in the original button gesture, before any await.
    async enterVR() {
        if (this._enteringVR || this.vr.active) return;
        const fromStart = this.introPhase === 'aerial';
        if (!fromStart && !this.isPaused) return;
        this._enteringVR = true;
        this.startVrButton.disabled = this.pauseVrButton.disabled = true;
        this.vrStatus.textContent = this.pauseVrStatus.textContent = '';
        if (fromStart) this.beginPlay({ requestLock: false });
        try {
            await this.vr.enter();
        } catch (error) {
            console.warn('Could not start VR:', error);
            const message = error?.name === 'NotAllowedError'
                ? 'Headset access was not granted. Try Enter VR again.'
                : 'Could not start the headset session. Check the headset and try again.';
            if (fromStart) {
                this.introPhase = 'aerial';
                this.isRunning = false;
                this.player.disable();
                this.uiOverlay.classList.remove('active');
                this.startScreen.classList.remove('hidden');
                this.vrStatus.textContent = message;
            } else {
                this.isPaused = true;
                this.pauseMenu.classList.remove('hidden');
                this.player.disable();
                this.pauseVrStatus.textContent = message;
            }
        } finally {
            this._enteringVR = false;
            this.startVrButton.disabled = this.pauseVrButton.disabled = false;
        }
    }

    onVRStart() {
        this.startScreen.classList.add('hidden');
        this.pauseMenu.classList.add('hidden');
        this.isPaused = false;
        this.mobileControls?.disable();
        this._savedVRShadows = this.renderer.shadowMap.enabled;
        this.renderer.shadowMap.enabled = false;
    }

    onVREnd() {
        if (typeof this._savedVRShadows === 'boolean') {
            this.renderer.shadowMap.enabled = this._savedVRShadows;
            this._savedVRShadows = undefined;
        }
        // A failed entry is restored by enterVR's catch; successful exits
        // return to the pause menu without unexpectedly capturing the mouse.
        if (!this._enteringVR) this.pause();
    }

    // ==========================================================
    //  INFO CARD
    // ==========================================================
    // Any interactable without an interiorId/onInteract shows this
    // card on E: name + type badge + description. Toggled by E,
    // hidden when the player looks away, pauses, or teleports.

    toggleInfoCard(userData) {
        if (this._infoCardTarget === userData && !this.infoCard.classList.contains('hidden')) {
            this.hideInfoCard();
        } else {
            this.showInfoCard(userData);
        }
    }

    showInfoCard(userData) {
        if (!this.infoCard || !userData) return;
        const typeLabels = {
            building: 'Building',
            landmark: 'Landmark',
            chalkboard: 'Chalkboard',
            sign: 'Sign',
            attraction: 'Attraction',
            shop: 'Shop',
            storefront: 'Shop',
            district: 'District',
            statue: 'Statue',
            gate: 'Gate',
            cabin: 'Cabin',
            venue: 'Music Venue',
            museum: 'Museum',
            theater: 'Theater',
            exhibit: 'Exhibit'
        };
        const type = userData.type || 'landmark';
        this.infoCardType.textContent = typeLabels[type]
            || type.charAt(0).toUpperCase() + type.slice(1);
        this.infoCardTitle.textContent = userData.name || 'Unknown';
        this.infoCardBody.textContent = userData.description
            || 'A notable spot in Math World.';
        this.infoCard.classList.remove('hidden');
        this._infoCardTarget = userData;
    }

    hideInfoCard() {
        if (!this.infoCard) return;
        this.infoCard.classList.add('hidden');
        this._infoCardTarget = null;
    }

    getInteractables() {
        // When inside an interior, only the interior's interactables
        // count — the exterior is hidden and its entrance markers
        // shouldn't compete with the exit portal.
        if (this.inInterior && this.interiorContent && this.interiorContent.getInteractables) {
            return this.interiorContent.getInteractables();
        }
        if (this.locationContent && this.locationContent.getInteractables) {
            return this.locationContent.getInteractables();
        }
        return [];
    }

    // ==========================================================
    //  INTERIOR TRANSITIONS
    // ==========================================================
    // Buildings expose entrance markers tagged with `userData.interiorId`
    // (e.g. 'gratefulDeadArchive'). Pressing E on one calls enterInterior,
    // which hides the current locationGroup and instantiates an interior
    // scene. Inside, an exit portal (tagged `userData.exitInterior = true`)
    // triggers exitInterior, restoring the exterior and player position.

    async enterInterior(interiorId) {
        if (this.inInterior) return;
        const Ctor = INTERIORS[interiorId];
        if (!Ctor) {
            console.warn(`No interior registered for id: ${interiorId}`);
            return;
        }
        this.hideInfoCard();

        // Remember where we were outside so exit can restore position.
        this._savedExterior = {
            locationGroup: this.locationGroup,
            playerLocalPos: this.player.localPosition.clone(),
            playerYaw: this.player.yaw,
            playerPitch: this.player.pitch
        };

        // Hide exterior + regional terrain meshes (keep lights/sky for ambient).
        if (this.locationGroup) this.locationGroup.visible = false;
        this._hideRegionalTerrain(true);

        // Build the interior into a fresh group at world origin.
        this.interiorGroup = new THREE.Group();
        this.scene.add(this.interiorGroup);
        this.interiorContent = new Ctor(this.interiorGroup);
        await this.interiorContent.generate();

        // Retarget the player at the interior's spawn.
        const sp = this.interiorContent.getSpawnPoint();
        this.player.setLocationGroup(this.interiorGroup);
        this.player.setPositionOnGround(sp.x, sp.y ?? 1.7, sp.z);
        this.player.yaw = sp.yaw ?? 0;
        this.player.pitch = 0;

        // Swap terrain function (flat floor inside, usually).
        this.player.setTerrainFunction((x, z) => {
            return this.interiorContent.getTerrainHeight(x, z);
        });

        this.inInterior = true;
        this.currentInteriorId = interiorId;
        console.log(`Entered interior: ${this.interiorContent.name}`);
        this.showLocation(this.interiorContent.name || 'Interior');
    }

    exitInterior() {
        if (!this.inInterior) return;

        // Dispose interior geometry
        if (this.interiorContent && typeof this.interiorContent.dispose === 'function') {
            this.interiorContent.dispose();
        }
        this.scene.remove(this.interiorGroup);
        this._disposeGroup(this.interiorGroup);
        this.interiorGroup = null;
        this.interiorContent = null;

        // Restore exterior visibility
        if (this.locationGroup) this.locationGroup.visible = true;
        this._hideRegionalTerrain(false);

        // Restore terrain fn to the exterior's
        this.player.setTerrainFunction((x, z) => {
            if (this.locationContent && typeof this.locationContent.getTerrainHeight === 'function') {
                return this.locationContent.getTerrainHeight(x, z);
            }
            if (!this.terrain || !this.locationGroup) return 0;
            const worldX = this.locationGroup.position.x + x;
            const worldZ = this.locationGroup.position.z + z;
            const worldElevation = this.terrain.getElevationAtLocal(worldX, worldZ);
            return worldElevation - this.locationGroup.position.y;
        });

        // Restore player position + orientation
        const s = this._savedExterior;
        if (s) {
            this.player.setLocationGroup(s.locationGroup);
            this.player.localPosition.copy(s.playerLocalPos);
            this.player.yaw = s.playerYaw;
            this.player.pitch = s.playerPitch;
        }
        this._savedExterior = null;

        this.inInterior = false;
        this.currentInteriorId = null;
        console.log('Exited interior');
        if (this.currentLocation) this.showLocation(this.currentLocation.name);
    }

    _hideRegionalTerrain(hide) {
        if (!this.terrain) return;
        const visible = !hide;
        if (this.terrain.isCity) { this.terrain.setVisible(visible); return; }
        if (this.terrain.terrainMesh) this.terrain.terrainMesh.visible = visible;
        if (this.terrain.shorelinePatch) this.terrain.shorelinePatch.visible = visible;
        if (this.terrain.oceanMesh) this.terrain.oceanMesh.visible = visible;
        if (this.terrain.coastlineFoam) this.terrain.coastlineFoam.visible = visible;
        // Keep the sky visible so the interior has ambient color.
    }

    _disposeGroup(group) {
        if (!group) return;
        const geometries = new Set(), materials = new Set(), textures = new Set();
        group.traverse(obj => {
            // Instanced trees have per-tree GPU instance buffers as well as
            // nursery-shared geometry and materials.
            if (obj.isInstancedMesh) obj.dispose();
            if (obj.geometry) geometries.add(obj.geometry);
            for (const material of (Array.isArray(obj.material) ? obj.material : [obj.material])) {
                if (!material) continue;
                materials.add(material);
                if (material.map) textures.add(material.map);
            }
        });
        textures.forEach(texture => texture.dispose());
        materials.forEach(material => material.dispose());
        geometries.forEach(geometry => geometry.dispose());
    }

    async teleportTo(locationId, { holdControls = false } = {}) {
        if (locationId === this.currentLocationId || this._travelInProgress) return;
        destinationFor(locationId); // reject unavailable destinations before changing state
        this._travelInProgress = true;
        this._travelingTo = locationId;
        try {

        // If the player is currently inside an interior, exit it so
        // their state is back in exterior coordinates before we swap
        // locations.
        if (this.inInterior) this.exitInterior();

        this.hideInfoCard();
        this.boost?.stop();
        this.player.disable();
        this.isRunning = false;

        await this.loadLocation(locationId);

        const { location: locData, region, spawn } = destinationFor(locationId);
        this.player.setLocationGroup(this.locationGroup);
        this.player.setTerrainFunction((x, z) => {
            if (this.locationContent && typeof this.locationContent.getTerrainHeight === 'function') {
                return this.locationContent.getTerrainHeight(x, z);
            }
            return this.terrain.getElevationAtLocal(this.locationGroup.position.x + x, this.locationGroup.position.z + z) - this.locationGroup.position.y;
        });
        this.player.placeOnTerrain(spawn.x, spawn.z);
        if (spawn.yaw !== undefined) {
            this.player.yaw = spawn.yaw;
            this.player.pitch = 0;
        }

        // Applying the yaw must also update the camera before any fly-in starts.
        this.player.updateCamera();
        this.isRunning = !holdControls;
        if (!holdControls) {
            this.player.enable();
            if (this.mobileControls && this.mobileControls.isTouch()) this.mobileControls.enable();
        }

        const regionLabel = cityLabel(region) || (
            locationId === 'monterey' ? 'Monterey Bay' :
            region === 'bayArea' ? 'SF Bay Area' :
            region === 'santaBarbara' ? 'Santa Barbara' :
            region === 'laBasin' ? 'Greater LA' :
            region === 'sedona' ? 'Sedona' :
            region === 'vegas' ? 'Las Vegas' :
            region === 'montreal' ? 'Montréal' :
            region === 'laguna' ? 'Laguna Beach' :
            region === 'barbuda' ? 'Barbuda' :
            region === 'chillicothe' ? 'Illinois River Valley' :
            region === 'russianRiver' ? 'Sonoma County' :
            region === 'santaMonica' ? 'Santa Monica' :
            region === 'malibu' ? 'Malibu' :
            region === 'boise' ? 'Boise' :
            region === 'singapore' ? 'Singapore' :
            region === 'chicago' ? 'Chicago' :
            'Santa Cruz');
        if (!holdControls) this.showLocation(`${locData.name} - ${regionLabel}`);
        } catch (error) {
            this.isRunning = true;
            this.player.enable();
            throw error;
        } finally {
            this._travelInProgress = false;
            this._travelingTo = null;
        }
    }

    onPointerLockChange() {
        if (this._enteringVR || this.vr?.active) return;
        if (document.pointerLockElement === this.canvas) {
            console.log('Pointer locked - mouse look enabled');
            this.clickToLook.classList.add('hidden');
            this._noPointerLock = false;

            // Make sure player is enabled when we have pointer lock
            if (this.introPhase === 'ready' && !this.isRunning) {
                this.isRunning = true;
                this.uiOverlay.classList.add('active');
                this.player.enable();
                this.startScreen.classList.add('hidden');
            }
        } else {
            console.log('Pointer unlocked - opening pause menu');
            // Show pause menu on desktop when play session is active
            if (this.introPhase === 'ready' && this.isRunning) {
                if ((!this.mobileControls || !this.mobileControls.isTouch()) && !this.atlas.isActive) {
                    this.pause();
                }
            }
        }
    }

    onKeyDown(e) {
        if (this._enteringVR || this.vr?.active) return;
        // Enter on the start screen acts like clicking "Enter the world"
        if (this.introPhase === 'aerial' && e.code === 'Enter' && e.target !== this.startVrButton) {
            e.preventDefault();
            this.beginZoom();
            return;
        }

        // Atlas handles its own keys (M, Escape) when atlas is relevant
        if (this.introPhase === 'ready' && !this.isPaused && this.atlas.handleKeyDown(e)) {
            return;
        }

        // F3 toggles FPS at any time after load
        if (e.code === 'F3') {
            e.preventDefault();
            this.toggleFps();
            return;
        }

        // Pause menu shortcuts
        if (this.isPaused) {
            if (e.code === 'Escape') {
                e.preventDefault();
                this.resume();
            } else if (e.code === 'KeyM') {
                e.preventDefault();
                this.resume(false);
                this.atlas.open();
            } else if (e.code === 'KeyH') {
                this.controlsHint.classList.toggle('hidden');
            }
            return;
        }

        if (!this.isRunning) return;

        if (e.code === 'KeyH') this.controlsHint.classList.toggle('hidden');

        // Escape forces browser to drop pointer lock; onPointerLockChange will then pause.
        // This explicit branch is only hit if pointer lock wasn't acquired.
        if (e.code === 'Escape' && !document.pointerLockElement) {
            e.preventDefault();
            this.pause();
            return;
        }

        // Teleport keys (quick access)
        if (e.code === 'Digit1') this.teleportTo('mchenryLibrary');
        if (e.code === 'Digit2') this.teleportTo('steamerLane');
        if (e.code === 'Digit3') this.teleportTo('boardwalk');
    }

    pause() {
        if (this.isPaused) return;
        this.isPaused = true;
        this.pauseMenu.classList.remove('hidden');
        this.updateVRMenu();
        if (this.mapCredit) this.mapCredit.textContent = this.terrain?.credit || '';
        this.clickToLook.classList.add('hidden');
        this.hideInfoCard();
        // Disable player (also clears held keys) so no input leaks through the menu.
        if (this.player) this.player.disable();
    }

    resume(relock = true) {
        if (!this.isPaused) return;
        this.isPaused = false;
        this.pauseMenu.classList.add('hidden');
        if (this.player) this.player.enable();
        if (this.mobileControls?.isTouch()) this.mobileControls.enable();
        if (relock && (!this.mobileControls || !this.mobileControls.isTouch())) {
            setTimeout(() => this.requestPointerLock(), 80);
        }
    }

    toggleFps() {
        this.fpsVisible = !this.fpsVisible;
        this.fpsCounter.classList.toggle('hidden', !this.fpsVisible);
    }

    onResize() {
        // A hidden/minimized window can report zero size; a 0 aspect
        // poisons the projection matrix with NaNs and kills raycasts.
        if (window.innerWidth === 0 || window.innerHeight === 0) return;
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    animate(time, frame) {
        const delta = this.clock.getDelta();

        if (this.vr?.active) {
            this.vr.update(delta, frame);
            if (this.locationContent && typeof this.locationContent.update === 'function') {
                this.locationContent.update(delta, this.clock.getElapsedTime(), this.camera.getWorldPosition(this._eye), this.camera);
            }
        } else if (this.atlas.isActive) {
            this.atlas.update(delta);
            // Compass/altitude aren't meaningful inside the Atlas.
            if (this.hud) this.hud.classList.add('hidden');
            if (this.speedIndicator) this.speedIndicator.classList.add('hidden');
            this.hideInfoCard();
        } else if (this.isPaused) {
            // Paused: hold still, HUD and world freeze.
        } else if (this.isRunning) {
            this.player.update(delta);
            this.updateHUD();
            // Per-frame animation hook for location-specific content
            // (butterflies at Steamer Lane, waves, etc.)
            // Per-frame hooks — interior takes priority when active.
            if (this.inInterior && this.interiorContent && typeof this.interiorContent.update === 'function') {
                this.interiorContent.update(delta, this.clock.getElapsedTime());
            } else if (this.locationContent && typeof this.locationContent.update === 'function') {
                this.locationContent.update(delta, this.clock.getElapsedTime(), this.camera.getWorldPosition(this._eye), this.camera);
            }

        }

        this.updateLookHint();
        this.updateFps(delta);
        this.renderer.render(this.scene, this.camera);
    }

    updateHUD() {
        if (!this.hud || !this.player) return;

        // Reveal HUD once gameplay begins
        if (this.hud.classList.contains('hidden')) {
            this.hud.classList.remove('hidden');
        }

        // --- Compass ---
        // Player yaw=0 means looking along world -Z (treated as north).
        // Positive yaw rotates CCW about +Y, so heading in degrees = (-yaw + 360) % 360.
        const yawDeg = this.player.yaw * 180 / Math.PI;
        const heading = ((-yawDeg) % 360 + 360) % 360;

        if (this.compassDial) {
            // Rotate dial so "N" on the dial points to world north relative to player facing.
            this.compassDial.style.transform = `rotate(${-heading}deg)`;
        }
        if (this.compassHeading) {
            const cardinal = this._headingCardinal(heading);
            this.compassHeading.textContent = `${heading.toFixed(0).padStart(3, '0')}° ${cardinal}`;
        }

        // --- Altitude (eye level above sea level) ---
        if (this.altValue) {
            let worldY = this.player.localPosition.y;
            if (this.locationGroup) worldY += this.locationGroup.position.y;
            const meters = Math.round(worldY);
            this.altValue.textContent = meters >= 1000
                ? `${(meters / 1000).toFixed(2)} km`
                : `${meters} m`;
        }

        // --- Street name, in the cities that know their streets ---
        if (this.streetName && (this._streetTick = (this._streetTick || 0) + 1) % 20 === 0) {
            const street = (!this.inInterior && this.locationContent?.streetAt?.(this.player.localPosition)) || '';
            if (street !== this.streetName.textContent) this.streetName.textContent = street;
            this.streetName.classList.toggle('hidden', !street);
        }

        // --- Speed boost indicator ---
        if (this.speedIndicator) {
            const boosting = this.player.keys.run && this.player.speedMultiplier > 1.01;
            this.speedIndicator.classList.toggle('hidden', !boosting);
            if (boosting) {
                const mult = this.player.speedMultiplier;
                if (this.speedValue) this.speedValue.textContent = `${mult.toFixed(1)}x`;
                if (this.speedBarFill) {
                    const max = this.player.maxSpeedMultiplier || 50;
                    // Log scale feels more natural for the 1-50 range.
                    const t = Math.min(1, Math.log(mult) / Math.log(max));
                    this.speedBarFill.style.width = `${(t * 100).toFixed(1)}%`;
                }
            }
        }
    }

    _headingCardinal(h) {
        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        return dirs[Math.round(h / 45) % 8];
    }

    /** Say how to look around whenever the mouse is not captured. */
    updateLookHint() {
        const show = this.introPhase === 'ready' && this.isRunning && !this.isPaused && !this.atlas.isActive && !this.vr?.active
            && document.pointerLockElement !== this.canvas && !this.mobileControls?.isTouch();
        const text = !show ? '' : this._noPointerLock ? 'Drag to look around' : 'Click to look with the mouse, or drag';
        if (text === this._lookHint) return;
        this._lookHint = text;
        this.clickToLook.classList.toggle('hidden', !show);
        if (show) this.clickToLook.textContent = text;
    }

    updateFps(delta) {
        if (!this.fpsVisible || !this.fpsCounter) return;

        this.fpsFrameCount++;
        this.fpsElapsed += delta;
        if (this.fpsElapsed >= 0.5) {
            const fps = this.fpsFrameCount / this.fpsElapsed;
            this.fpsLastValue = fps;
            this.fpsFrameCount = 0;
            this.fpsElapsed = 0;
            this.fpsCounter.textContent = `${fps.toFixed(0)} FPS`;
            this.fpsCounter.classList.toggle('warn', fps < 45 && fps >= 25);
            this.fpsCounter.classList.toggle('bad', fps < 25);
        }
    }
}

window.mathWorld = new MathWorld();
