/** WebXR pilot for the McHenry exterior. One unit is one metre. */
import * as THREE from 'three';
import { createVrHud } from './vrHud.js';

export const VR_WALK_SPEED = 1.65;
export const VR_SNAP_ANGLE = Math.PI / 6;
export const VR_MAX_TELEPORT = 12;
const UP = new THREE.Vector3(0, 1, 0);

/** xr-standard controllers put thumbstick axes at 2,3; some expose only 0,1. */
export function readStick(source) {
    const axes = source?.gamepad?.axes;
    if (!axes || axes.length < 2) return { x: 0, y: 0 };
    const offset = axes.length >= 4 ? 2 : 0;
    const x = Number.isFinite(axes[offset]) ? axes[offset] : 0;
    const y = Number.isFinite(axes[offset + 1]) ? axes[offset + 1] : 0;
    const mag = Math.hypot(x, y);
    if (mag <= .18) return { x: 0, y: 0 };
    const amount = Math.min(1, (mag - .18) / .82) / mag;
    return { x: x * amount, y: y * amount };
}

/** Rotate around the wearer's current head position, not the room origin. */
export function snapTurnAroundHead(rig, headWorld, radians) {
    const offset = rig.position.clone().sub(headWorld);
    offset.y = 0;
    offset.applyAxisAngle(UP, radians);
    rig.position.x = headWorld.x + offset.x;
    rig.position.z = headWorld.z + offset.z;
    rig.rotation.y += radians;
    rig.updateMatrixWorld(true);
}

/** Compute a point on terrain hit by a forward pointing controller ray. */
export function findGroundTarget(origin, direction, group, groundHeight, maxDistance = VR_MAX_TELEPORT) {
    if (!group || typeof groundHeight !== 'function' || direction.y >= -.015) return null;
    group.updateWorldMatrix(true, false);
    const dir = direction.clone().normalize();
    let previous = null;
    for (let distance = .2; distance <= maxDistance; distance += .2) {
        const world = origin.clone().addScaledVector(dir, distance);
        const local = group.worldToLocal(world.clone());
        const height = groundHeight(local.x, local.z);
        if (!Number.isFinite(height)) return null;
        const gap = local.y - height;
        if (gap <= 0 && previous) {
            const t = previous.gap / (previous.gap - gap);
            const hitLocal = previous.local.clone().lerp(local, t);
            hitLocal.y = groundHeight(hitLocal.x, hitLocal.z);
            return { local: hitLocal, world: group.localToWorld(hitLocal.clone()), distance };
        }
        if (gap <= 0) return null;
        previous = { gap, local };
    }
    return null;
}

export class VRMode {
    constructor(world, { onStart = () => {}, onEnd = () => {}, onStatus = () => {} } = {}) {
        this.world = world;
        this.renderer = world.renderer;
        this.camera = world.camera;
        this.player = world.player;
        this.onStart = onStart; this.onEnd = onEnd; this.onStatus = onStatus;
        this.active = false; this.entering = false; this.session = null;
        this.rig = new THREE.Group(); this.rig.name = 'VR player rig';
        this.controllers = [];
        this.teleportRay = new THREE.Raycaster();
        this.interactionRay = new THREE.Raycaster();
        this.lastHeadWorld = new THREE.Vector3();
        this.lastHeadDirection = new THREE.Vector3(0, 0, -1);
        this.hasHeadPose = false; this.helpShown = false; this.snapArmed = true;
        this.targetTimer = 0; this.currentTarget = null;
    }

    /** Call directly in a click/gesture handler: requestSession precedes any await. */
    async enter() {
        if (this.active || this.entering) return;
        if (this.world.currentLocationId !== 'ucscCampus' || this.world.inInterior || !this.world.locationGroup) {
            throw new Error('Enter VR from the UC Santa Cruz campus made for headsets.');
        }
        if (!this.player.locationGroup) throw new Error('The McHenry courtyard is not ready yet.');
        if (!globalThis.navigator?.xr) throw new Error('Immersive VR is not available in this browser.');
        this.entering = true;
        let session;
        try {
            const requested = navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
            session = await requested;
            this.session = session;
            this._begin(session);
            await this.renderer.xr.setSession(session);
            if (!this.active) throw new Error('The VR session ended before it was ready.');
            this.onStatus('VR session ready.');
        } catch (error) {
            if (session && session === this.session) {
                try { await session.end(); } catch (_) { /* already ended */ }
                if (this.active) this._end();
            }
            throw error;
        } finally {
            this.entering = false;
        }
    }

    _begin(session) {
        const player = this.player;
        this.saved = { parent: this.camera.parent, enabled: player.enabled,
            running: this.world.isRunning, fov: this.camera.fov, aspect: this.camera.aspect,
            near: this.camera.near, far: this.camera.far, zoom: this.camera.zoom };
        // Mark the setup as owned before touching the scene so a failed
        // initialization can unwind the same way as an ordinary exit.
        this.active = true;
        this.started = false; this.hasHeadPose = false;
        const feet = player.localPosition.clone(); feet.y -= player.eyeHeight;
        player.locationGroup.localToWorld(feet);
        this.rig.position.copy(feet); this.rig.rotation.set(0, player.yaw, 0);
        this.world.scene.add(this.rig); this.rig.add(this.camera);
        this.camera.position.set(0, 0, 0); this.camera.quaternion.identity();
        this.camera.updateMatrixWorld(true);
        player.disable(); this.world.isRunning = false;
        this.world.hideInfoCard?.();
        this.hasHeadPose = false; this.helpShown = false;
        this.snapArmed = true; this.targetTimer = 0; this.currentTarget = null;
        this.hud = createVrHud(this.rig, { camera: this.camera });
        for (let index = 0; index < 2; index++) this._createController(index);
        this._ended = () => this._end();
        session.addEventListener('end', this._ended, { once: true });
        this.started = true;
        this.onStart();
    }

    _createController(index) {
        const controller = this.renderer.xr.getController(index);
        const rayGeometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -3)
        ]);
        const line = new THREE.Line(rayGeometry, new THREE.LineBasicMaterial({ color: 0xb8ede1, transparent: true, opacity: .8, depthTest: false }));
        line.name = 'VR controller pointer'; line.visible = false; controller.add(line);
        const reticle = new THREE.Mesh(new THREE.RingGeometry(.14, .20, 24),
            new THREE.MeshBasicMaterial({ color: 0xe3d39c, side: THREE.DoubleSide, depthTest: false }));
        reticle.rotation.x = -Math.PI / 2; reticle.visible = false; reticle.userData.noCollision = true;
        this.world.scene.add(reticle);
        const entry = { controller, line, reticle, source: null };
        entry.connected = event => { entry.source = event.data; line.visible = true; };
        entry.disconnected = () => { entry.source = null; line.visible = false; reticle.visible = false; this.currentTarget = null; };
        entry.select = () => { if (this.active) this._select(entry); };
        controller.addEventListener('connected', entry.connected);
        controller.addEventListener('disconnected', entry.disconnected);
        controller.addEventListener('select', entry.select);
        this.rig.add(controller); this.controllers.push(entry);
    }

    _source(hand) {
        return this.controllers.find(item => item.source?.handedness === hand)?.source || null;
    }

    _setHeadPose(frame) {
        const reference = this.renderer.xr.getReferenceSpace();
        if (!reference) return false;
        const pose = frame?.getViewerPose(reference);
        if (!pose) return false;
        const p = pose.transform.position;
        const q = pose.transform.orientation;
        const head = new THREE.Vector3(p.x, p.y, p.z);
        this.rig.updateMatrixWorld(true);
        this.lastHeadWorld.copy(this.rig.localToWorld(head));
        this.lastHeadDirection.set(0, 0, -1)
            .applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w))
            .applyQuaternion(this.rig.getWorldQuaternion(new THREE.Quaternion())).normalize();
        this.hasHeadPose = true;
        return true;
    }

    _localHead() {
        this.player.locationGroup.updateWorldMatrix(true, false);
        return this.player.locationGroup.worldToLocal(this.lastHeadWorld.clone());
    }

    // The campus can expose elevated walking surfaces separately from its
    // terrain height field. Only step onto a nearby surface; a bridge far
    // above the user's current floor must not pull them up from underneath.
    _floorAt(x, z) {
        const terrain = this.player.getGroundHeight(x, z);
        const bridge = this.world.locationContent?.getBridgeSurfaceHeight?.(x, z);
        if (!Number.isFinite(bridge)) return terrain;
        const reference = this.player.locationGroup.worldToLocal(this.rig.position.clone()).y;
        return bridge <= reference + .5 && bridge >= reference - .5
            ? Math.max(terrain, bridge) : terrain;
    }

    _syncPlayer() {
        if (!this.hasHeadPose || !this.player.locationGroup) return;
        const local = this._localHead();
        const floor = this._floorAt(local.x, local.z);
        if (!Number.isFinite(floor)) return;
        this.player.localPosition.set(local.x, floor + this.player.eyeHeight, local.z);
    }

    // The headset can also move inside the user's tracked room. Keep its
    // physical floor aligned with the terrain under that tracked position.
    _alignFloor() {
        const local = this._localHead();
        const floor = this._floorAt(local.x, local.z);
        if (!Number.isFinite(floor)) return;
        const worldFloor = this.player.locationGroup.localToWorld(new THREE.Vector3(local.x, floor, local.z));
        const difference = worldFloor.y - this.rig.position.y;
        this.rig.position.y += difference;
        this.lastHeadWorld.y += difference;
    }

    _move(delta, stick) {
        if (!this.hasHeadPose || (!stick.x && !stick.y)) return;
        const forward = this.lastHeadDirection.clone(); forward.y = 0;
        if (forward.lengthSq() < .0001) return;
        forward.normalize();
        const right = new THREE.Vector3(-forward.z, 0, forward.x);
        const step = right.multiplyScalar(stick.x).addScaledVector(forward, -stick.y)
            .multiplyScalar(VR_WALK_SPEED * Math.min(.05, delta));
        const old = this._localHead();
        const targetWorld = this.lastHeadWorld.clone().add(step);
        const target = this.player.locationGroup.worldToLocal(targetWorld);
        this._syncPlayer();
        if (!this.player.checkObjectCollision(target.x, target.z).blocked) {
            const oldGround = this._floorAt(old.x, old.z);
            const newGround = this._floorAt(target.x, target.z);
            if (Number.isFinite(newGround) && Math.abs(newGround - oldGround) <= .5) {
                this.rig.position.x += step.x; this.rig.position.z += step.z;
                this.rig.position.y += newGround - oldGround;
                this.lastHeadWorld.add(step); this.lastHeadWorld.y += newGround - oldGround;
                this.rig.updateMatrixWorld(true);
            }
        }
    }

    _aim(entry) {
        if (!entry?.source || !this.hasHeadPose) return null;
        entry.controller.updateWorldMatrix(true, false);
        const origin = entry.controller.getWorldPosition(new THREE.Vector3());
        const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(entry.controller.getWorldQuaternion(new THREE.Quaternion())).normalize();
        this.interactionRay.set(origin, direction); this.interactionRay.far = 3.5;
        const hits = this.interactionRay.intersectObjects(this.player.interactables, true);
        for (const hit of hits) {
            if (hit.point.distanceTo(this.lastHeadWorld) > 3.5) continue;
            const target = this.player.findInteractableParent(hit.object);
            if (target) return { type: 'interaction', object: target, point: hit.point, distance: hit.distance };
        }
        const ground = findGroundTarget(origin, direction, this.player.locationGroup,
            (x, z) => this._floorAt(x, z));
        if (!ground) return null;
        const headLocal = this._localHead();
        const oldGround = this._floorAt(headLocal.x, headLocal.z);
        // Do not teleport through walls or onto a very different elevation.
        this._syncPlayer();
        if (!Number.isFinite(oldGround) || Math.abs(ground.local.y - oldGround) > 1.5 ||
            this.player.checkObjectCollision(ground.local.x, ground.local.z).blocked) return null;
        return { type: 'ground', ...ground };
    }

    _preview(entry) {
        const target = this._aim(entry);
        this.currentTarget = target;
        for (const item of this.controllers) item.reticle.visible = false;
        if (!target) { this.hud.hidePrompt(); return; }
        if (target.type === 'ground') {
            entry.reticle.position.copy(target.world); entry.reticle.position.y += .04; entry.reticle.visible = true;
            this.hud.showPrompt('Trigger · Teleport');
        } else {
            const ud = target.object.userData;
            this.hud.showPrompt(`Trigger · ${ud.interactionType || 'Explore'}${ud.name ? ` ${ud.name}` : ''}`);
        }
    }

    _select(entry) {
        if (this.hud.isInfoVisible()) { this.hud.hideInfo(); return; }
        const target = this._aim(entry);
        if (!target) return;
        if (target.type === 'interaction') {
            const data = target.object.userData;
            if (data.interiorId || data.exitInterior || typeof data.onInteract === 'function') {
                this.hud.showInfo({ name: data.name || 'Interior', type: 'Coming later',
                    description: 'This doorway or activity is not yet available in VR. Continue exploring the McHenry courtyard.' });
            } else this.hud.showInfo(data);
            return;
        }
        const headLocal = this._localHead();
        const previousGround = this._floorAt(headLocal.x, headLocal.z);
        const displacement = target.world.clone().sub(this.lastHeadWorld);
        this.rig.position.x += displacement.x; this.rig.position.z += displacement.z;
        this.rig.position.y += target.local.y - previousGround;
        this.rig.updateMatrixWorld(true);
        this.lastHeadWorld.x = target.world.x; this.lastHeadWorld.z = target.world.z;
        this.lastHeadWorld.y += target.local.y - previousGround;
        this._syncPlayer();
        this.currentTarget = null;
    }

    update(delta, frame) {
        if (!this.active || !frame || !this._setHeadPose(frame)) return;
        this._alignFloor();
        const left = readStick(this._source('left'));
        const right = readStick(this._source('right'));
        // Avoid moving while the help or an information panel is displayed.
        if (!this.hud.isInfoVisible()) {
            this._move(delta, left);
            if (this.snapArmed && Math.abs(right.x) > .65) {
                snapTurnAroundHead(this.rig, this.lastHeadWorld, -Math.sign(right.x) * VR_SNAP_ANGLE);
                this.snapArmed = false;
            } else if (Math.abs(right.x) < .25) this.snapArmed = true;
        }
        this._syncPlayer();
        // r160 updates camera pose from XR immediately before render. Updating
        // it here as well makes anchored UI use this frame's current pose.
        this.renderer.xr.updateCamera(this.camera);
        if (!this.helpShown) { this.hud.showHelp(); this.helpShown = true; }
        this.hud.update(delta);
        this.targetTimer -= delta;
        if (this.targetTimer <= 0 && !this.hud.isInfoVisible()) {
            this.targetTimer = .15;
            const source = this.controllers.find(item => item.source?.handedness === 'right') || this.controllers.find(item => item.source);
            if (source) this._preview(source); else { this.hud.hidePrompt(); for (const item of this.controllers) item.reticle.visible = false; }
        }
    }

    _end() {
        if (!this.active) return;
        this._syncPlayer();
        this.active = false;
        const session = this.session; this.session = null;
        if (session && this._ended) session.removeEventListener('end', this._ended);
        for (const item of this.controllers) {
            item.controller.removeEventListener('connected', item.connected);
            item.controller.removeEventListener('disconnected', item.disconnected);
            item.controller.removeEventListener('select', item.select);
            item.controller.remove(item.line); item.line.geometry.dispose(); item.line.material.dispose();
            this.rig.remove(item.controller); this.world.scene.remove(item.reticle);
            item.reticle.geometry.dispose(); item.reticle.material.dispose();
        }
        this.controllers = [];
        this.hud?.dispose(); this.hud = null;
        this.rig.remove(this.camera); this.world.scene.remove(this.rig);
        if (this.saved.parent) this.saved.parent.add(this.camera);
        this.camera.fov = this.saved.fov; this.camera.aspect = this.saved.aspect;
        this.camera.near = this.saved.near; this.camera.far = this.saved.far; this.camera.zoom = this.saved.zoom;
        this.camera.updateProjectionMatrix();
        if (this.hasHeadPose) {
            const d = this.lastHeadDirection;
            this.player.yaw = Math.atan2(-d.x, -d.z);
            this.player.pitch = THREE.MathUtils.clamp(Math.asin(-d.y), this.player.minPitch, this.player.maxPitch);
        }
        this.player.updateCamera();
        this.world.isRunning = this.saved.running;
        if (this.saved.enabled) this.player.enable();
        if (this.started) { this.started = false; this.onEnd(); }
    }
}
