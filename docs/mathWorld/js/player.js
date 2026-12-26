/**
 * Math World - First-Person Player Controller
 * Works in local coordinates within Santa Cruz terrain
 * Features flight mode and accelerating speed boost
 */

import * as THREE from 'three';

export class Player {
    constructor(camera, canvas, mathWorld, locationGroup) {
        this.camera = camera;
        this.canvas = canvas;
        this.mathWorld = mathWorld;
        this.locationGroup = locationGroup;

        // Position within current location (relative to location group)
        this.localPosition = new THREE.Vector3(0, 1.7, 10);
        this.velocity = new THREE.Vector3();
        this.direction = new THREE.Vector3();

        // Player state
        this.enabled = false;

        // Movement settings
        this.walkSpeed = 5;
        this.runSpeed = 10;
        this.flySpeed = 8;          // Base vertical flight speed
        this.gravity = 20;
        this.eyeHeight = 1.7;

        // Speed boost (increases while Shift is held)
        this.speedMultiplier = 1;
        this.baseSpeedMultiplier = 2;    // Initial boost when holding shift
        this.maxSpeedMultiplier = 50;    // Maximum speed multiplier
        this.speedBoostInterval = 2;      // Seconds between speed increases
        this.speedBoostGrowth = 1.5;      // Multiplier growth per interval
        this.shiftHeldTime = 0;           // Time shift has been held
        this.lastSpeedBoostTime = 0;      // Last time speed was boosted

        // Mouse look
        this.yaw = 0;
        this.pitch = 0;
        this.mouseSensitivity = 0.002;
        this.dragSensitivity = 0.004;     // a drag is shorter than a free sweep of the mouse
        this.drag = null;                 // mouse look by dragging, when the pointer is not locked
        this.dragged = false;             // the last press was a drag, not a click
        this.minPitch = -Math.PI / 2 + 0.1;
        this.maxPitch = Math.PI / 2 - 0.1;

        // Terrain function (set by main.js)
        this.getTerrainHeight = null;

        // Input state
        this.keys = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            run: false,
            fly: false    // Space now used for flying up
        };

        // Flight state
        this.isGrounded = true;
        this.isFlying = false;

        // Interaction
        this.interactionRange = 3;
        this.raycaster = new THREE.Raycaster();
        this.interactionPrompt = document.getElementById('interaction-prompt');
        this.currentInteractable = null;

        // Mobile controls reference
        this.mobileControls = null;

        // Collision detection
        this.collisionRaycaster = new THREE.Raycaster();
        this.playerRadius = 0.4; // Player collision radius
        this.stepHeight = 0.5;   // Max step height player can walk up
        // Locations are static once built. Rebuild these lists when the scene
        // changes instead of walking thousands of meshes on every frame.
        this.collidables = [];
        this.interactables = [];
        this.refreshSceneObjects();

        this.setupEventListeners();
    }

    setupEventListeners() {
        document.addEventListener('mousemove', (e) => this.onMouseMove(e));
        // Browsers may refuse pointer lock, so holding the button and dragging also looks around.
        this.canvas?.addEventListener?.('pointerdown', (e) => this.onDragStart(e));
        document.addEventListener('pointermove', (e) => this.onDragMove(e));
        const release = () => { this.drag = null; };
        for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, release);
        globalThis.addEventListener?.('blur', release);
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));
    }

    onMouseMove(event) {
        if (!this.enabled) return;

        // Only process mouse movement when pointer is locked
        if (document.pointerLockElement !== this.canvas) return;

        this.look((event.movementX || 0) * this.mouseSensitivity, (event.movementY || 0) * this.mouseSensitivity);
    }

    look(right, down) {
        this.yaw -= right;
        this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch - down));
    }

    onDragStart(event) {
        this.dragged = false;
        if (!this.enabled || event.pointerType === 'touch' || event.button > 0 || document.pointerLockElement === this.canvas) return;
        this.drag = { x: event.clientX, y: event.clientY, travel: 0 };
        try { this.canvas.setPointerCapture?.(event.pointerId); } catch { /* the release is then seen only inside the window */ }
    }

    onDragMove(event) {
        if (!this.drag) return;
        if (!this.enabled || document.pointerLockElement === this.canvas) { this.drag = null; return; }
        const dx = event.clientX - this.drag.x, dy = event.clientY - this.drag.y;
        this.drag.x = event.clientX; this.drag.y = event.clientY;
        this.drag.travel += Math.abs(dx) + Math.abs(dy);
        if (this.drag.travel > 4) this.dragged = true;
        this.look(dx * this.dragSensitivity, dy * this.dragSensitivity);
    }

    onKeyDown(event) {
        if (!this.enabled) return;

        switch (event.code) {
            case 'KeyW':
            case 'ArrowUp':
                this.keys.forward = true;
                break;
            case 'KeyS':
            case 'ArrowDown':
                this.keys.backward = true;
                break;
            case 'KeyA':
            case 'ArrowLeft':
                this.keys.left = true;
                break;
            case 'KeyD':
            case 'ArrowRight':
                this.keys.right = true;
                break;
            case 'ShiftLeft':
            case 'ShiftRight':
                if (!this.keys.run) {
                    // Start tracking shift hold time
                    this.shiftHeldTime = 0;
                    this.lastSpeedBoostTime = 0;
                    this.speedMultiplier = this.baseSpeedMultiplier;
                }
                this.keys.run = true;
                break;
            case 'Space':
                if (this.holdFly) break;    // still held down since before a boost
                this.keys.fly = true;
                this.isFlying = true;
                break;
            case 'KeyE':
                this.interact();
                break;
        }
    }

    onKeyUp(event) {
        switch (event.code) {
            case 'KeyW':
            case 'ArrowUp':
                this.keys.forward = false;
                break;
            case 'KeyS':
            case 'ArrowDown':
                this.keys.backward = false;
                break;
            case 'KeyA':
            case 'ArrowLeft':
                this.keys.left = false;
                break;
            case 'KeyD':
            case 'ArrowRight':
                this.keys.right = false;
                break;
            case 'ShiftLeft':
            case 'ShiftRight':
                this.keys.run = false;
                this.speedMultiplier = 1;
                this.shiftHeldTime = 0;
                break;
            case 'Space':
                this.keys.fly = false;
                this.holdFly = false;
                break;
        }
    }

    // Mobile controls support
    setMobileControls(controls) {
        this.mobileControls = controls;
    }

    handleMobileLook(dx, dy) {
        if (!this.enabled) return;
        this.yaw -= dx;
        this.pitch -= dy;
        this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    }

    tryInteract() {
        this.interact();
    }

    update(delta) {
        if (!this.enabled) return;
        // A background tab or stalled frame must not become a multi-metre
        // physics step. Input and gravity resume smoothly on the next frame.
        delta = Math.max(0, Math.min(Number.isFinite(delta) ? delta : 0, 0.05));

        // A boost (see boost.js) carries the player until it lands.
        if (this.mathWorld?.boost?.update(delta)) {
            this.updateCamera();
            this.hideInteractionPrompt();
            return;
        }

        // Update shift hold time and speed multiplier
        if (this.keys.run) {
            this.shiftHeldTime += delta;

            // Increase speed every speedBoostInterval seconds
            const boostIntervalsPassed = Math.floor(this.shiftHeldTime / this.speedBoostInterval);
            if (boostIntervalsPassed > this.lastSpeedBoostTime) {
                this.lastSpeedBoostTime = boostIntervalsPassed;
                this.speedMultiplier = Math.min(
                    this.maxSpeedMultiplier,
                    this.speedMultiplier * this.speedBoostGrowth
                );
                console.log(`Speed boost! Multiplier: ${this.speedMultiplier.toFixed(1)}x`);
            }
        }

        // Calculate movement direction based on yaw
        const forward = new THREE.Vector3(0, 0, -1);
        const right = new THREE.Vector3(1, 0, 0);

        forward.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
        right.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);

        this.direction.set(0, 0, 0);

        // Get input from keyboard or mobile controls
        let wantsFly = this.keys.fly;
        let usingAnalog = false;

        // Mobile joystick (analog) takes priority
        if (this.mobileControls && this.mobileControls.enabled) {
            const mobileInput = this.mobileControls.getMovement();

            // Check if analog joystick is being used
            const analogScale = Math.max(Math.abs(mobileInput.x), Math.abs(mobileInput.z));
            if (analogScale > 0.1) {
                usingAnalog = true;
                // Joystick input: x = left/right, z = forward/back
                // Need to rotate by camera yaw to get world direction
                const angle = this.yaw;
                // Forward is -Z in camera space, so joystick.z > 0 means forward
                // Right is +X in camera space, so joystick.x > 0 means right
                const rotatedX = mobileInput.x * Math.cos(angle) - mobileInput.z * Math.sin(angle);
                const rotatedZ = mobileInput.x * Math.sin(angle) + mobileInput.z * Math.cos(angle);
                this.direction.set(rotatedX, 0, -rotatedZ);
                // Don't normalize - keep analog magnitude for variable speed
            }

            if (mobileInput.jump) wantsFly = true;
        }

        // Only use keyboard if not using analog joystick
        if (!usingAnalog) {
            if (this.keys.forward) this.direction.add(forward);
            if (this.keys.backward) this.direction.sub(forward);
            if (this.keys.left) this.direction.sub(right);
            if (this.keys.right) this.direction.add(right);
            this.direction.normalize();
        }

        // Apply movement speed with multiplier
        const baseSpeed = this.keys.run ? this.runSpeed : this.walkSpeed;
        const speed = baseSpeed * this.speedMultiplier;
        const targetVelocityX = this.direction.x * speed;
        const targetVelocityZ = this.direction.z * speed;

        const acceleration = 1 - Math.exp(-10 * delta);
        this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVelocityX, acceleration);
        this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVelocityZ, acceleration);

        // Flight: holding Space (or mobile jump) floats up
        if (wantsFly) {
            const flyVelocity = this.flySpeed * this.speedMultiplier;
            this.velocity.y = flyVelocity;
            this.isGrounded = false;
            this.isFlying = true;
        } else {
            // Apply gravity even if "grounded" to facilitate walking off edges
            this.velocity.y -= this.gravity * delta;
        }

        // Remember the previous height so downward collision tests can catch
        // a platform crossed during this frame instead of tunneling through it.
        const previousY = this.localPosition.y;

        // Calculate proposed new position
        const newX = this.localPosition.x + this.velocity.x * delta;
        const newZ = this.localPosition.z + this.velocity.z * delta;
        const newY = this.localPosition.y + this.velocity.y * delta;

        // Cities resolve sliding collisions themselves, without raycasting.
        const place = this.mathWorld?.inInterior ? null : this.mathWorld?.locationContent;
        const horizontalCollision = place?.move ? { blocked: false } : this.checkObjectCollision(newX, newZ);
        if (place?.move) {
            [this.localPosition.x, this.localPosition.z] = place.move(this.localPosition.x, this.localPosition.z,
                newX, newZ, this.localPosition.y - this.eyeHeight);
        } else if (horizontalCollision.blocked) {
            // Hit a wall - can't move horizontally in that direction
            // Try to slide along the wall
            if (!this.checkObjectCollision(newX, this.localPosition.z).blocked) {
                this.localPosition.x = newX;
                this.velocity.z = 0;
            } else if (!this.checkObjectCollision(this.localPosition.x, newZ).blocked) {
                this.localPosition.z = newZ;
                this.velocity.x = 0;
            } else {
                this.velocity.x = 0;
                this.velocity.z = 0;
            }
        } else {
            this.localPosition.x = newX;
            this.localPosition.z = newZ;
        }

        // Update vertical position
        this.localPosition.y = newY;

        // Get effective ground height (terrain or building roof)
        const terrainY = this.getGroundHeight(this.localPosition.x, this.localPosition.z);
        const objectY = this.velocity.y <= 0
            ? this.getObjectSurfaceHeight(this.localPosition.x, this.localPosition.y, this.localPosition.z, previousY)
            : -Infinity;
        const groundY = Math.max(terrainY, objectY);

        if (this.localPosition.y <= groundY + this.eyeHeight) {
            this.localPosition.y = groundY + this.eyeHeight;
            // Zero out downward velocity when hitting ground
            if (this.velocity.y < 0) this.velocity.y = 0;
            this.isGrounded = true;
            this.isFlying = false;
        } else {
            // In the air
            this.isGrounded = false;
        }

        // Update camera
        this.updateCamera();

        // Check for interactables
        this.checkInteraction();
    }

    updateCamera() {
        if (!this.locationGroup) {
            // No location group - use local position directly
            this.camera.position.copy(this.localPosition);
        } else {
            // Transform local position through location group
            const worldPos = this.localPosition.clone();
            this.locationGroup.localToWorld(worldPos);
            this.camera.position.copy(worldPos);
        }

        // Apply camera rotation (yaw and pitch)
        const quaternion = new THREE.Quaternion();
        const yawQuat = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0), this.yaw
        );
        const pitchQuat = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(1, 0, 0), this.pitch
        );
        quaternion.multiplyQuaternions(yawQuat, pitchQuat);
        this.camera.quaternion.copy(quaternion);
    }

    getGroundHeight(x, z) {
        // Use external terrain function if provided
        if (this.getTerrainHeight) {
            return this.getTerrainHeight(x, z);
        }

        // Fallback: simple procedural terrain for local area
        let h = Math.sin(x * 0.03) * Math.cos(z * 0.025) * 3;
        h += Math.sin(x * 0.01 + z * 0.015) * 5;
        h += Math.sin(x * 0.05) * Math.sin(z * 0.04) * 1.5;
        const dist = Math.sqrt(x * x + z * z);
        if (dist < 25) h *= 0.3;
        return h;
    }

    // Check for horizontal collision with objects (walls, trees, buildings)
    checkObjectCollision(x, z) {
        if (!this.mathWorld || !this.locationGroup) {
            return { blocked: false };
        }

        const result = { blocked: false, hitObject: null };
        const place = this.mathWorld.inInterior ? null : this.mathWorld.locationContent;
        if (place?.move) {
            const [mx, mz] = place.move(this.localPosition.x, this.localPosition.z, x, z, this.localPosition.y - this.eyeHeight);
            result.blocked = Math.hypot(mx - x, mz - z) > 0.05;
            return result;
        }

        const feetY = this.localPosition.y - this.eyeHeight;
        const moveDir = new THREE.Vector3(x - this.localPosition.x, 0, z - this.localPosition.z);
        const moveDist = moveDir.length();
        if (moveDist < 0.001) return result;
        moveDir.normalize();
        this.locationGroup.updateWorldMatrix(true, false);
        const worldMoveDir = moveDir.clone().transformDirection(this.locationGroup.matrixWorld);
        const side = new THREE.Vector3(-moveDir.z, 0, moveDir.x);
        this.collisionRaycaster.far = moveDist + this.playerRadius;
        const collidables = this.getCollidables();

        // Sample both sides as well as the centre, at foot and torso height.
        // This approximates the width of the player and catches corners that a
        // single centre ray misses, while retaining wall sliding below.
        for (const height of [feetY + this.stepHeight + 0.1, feetY + this.eyeHeight - 0.2]) {
            for (const offset of [0, -this.playerRadius * 0.8, this.playerRadius * 0.8]) {
                const origin = new THREE.Vector3(this.localPosition.x, height, this.localPosition.z)
                    .addScaledVector(side, offset);
                this.locationGroup.localToWorld(origin);
                this.collisionRaycaster.set(origin, worldMoveDir);
                const hit = this.collisionRaycaster.intersectObjects(collidables, false)[0];
                if (hit && hit.distance < moveDist + this.playerRadius) {
                    result.blocked = true;
                    result.hitObject = hit.object;
                    return result;
                }
            }
        }

        return result;
    }

    // Find the highest surface crossed by the feet during this downward step.
    // The step-height allowance also lets the player walk onto low curbs.
    getObjectSurfaceHeight(x, y, z, previousY = y) {
        if (!this.mathWorld || !this.locationGroup) return -Infinity;
        const oldFeet = previousY - this.eyeHeight;
        const newFeet = y - this.eyeHeight;
        const place = this.mathWorld.inInterior ? null : this.mathWorld.locationContent;
        if (place?.surfaceHeight) return place.surfaceHeight(x, z, Math.max(oldFeet, newFeet) + this.stepHeight);
        const top = Math.max(oldFeet, newFeet) + this.stepHeight + 0.01;
        const bottom = Math.min(oldFeet, newFeet) - 0.01;
        const origin = new THREE.Vector3(x, top, z);
        this.locationGroup.updateWorldMatrix(true, false);
        this.locationGroup.localToWorld(origin);
        const down = new THREE.Vector3(0, -1, 0).transformDirection(this.locationGroup.matrixWorld);
        this.collisionRaycaster.set(origin, down);
        this.collisionRaycaster.far = top - bottom;
        for (const hit of this.collisionRaycaster.intersectObjects(this.getCollidables(), false)) {
            const surface = this.locationGroup.worldToLocal(hit.point.clone()).y;
            if (surface <= oldFeet + this.stepHeight && surface >= newFeet - 0.01) return surface;
        }
        return -Infinity;
    }

    // Call after adding or removing objects from an already active location.
    refreshSceneObjects() {
        this.collidables = [];
        this.interactables = [];
        if (!this.locationGroup) return;

        const visit = (object, noCollision = false, inInteractable = false) => {
            const excluded = noCollision || !!object.userData?.noCollision;
            const isInteractable = !!object.userData?.isInteractable;
            // A parent interactable already includes its descendants in raycasts.
            if (isInteractable && !inInteractable) this.interactables.push(object);
            if (object.isMesh && !excluded &&
                !(object.geometry?.boundingSphere && object.geometry.boundingSphere.radius < 0.1)) {
                this.collidables.push(object);
            }
            for (const child of object.children) visit(child, excluded, inInteractable || isInteractable);
        };
        visit(this.locationGroup);
    }

    getCollidables() {
        return this.collidables;
    }

    checkInteraction() {
        if (!this.mathWorld) return;

        this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
        this.raycaster.far = this.interactionRange;

        const intersects = this.raycaster.intersectObjects(this.interactables, true);

        const nearby = intersects.length || this.mathWorld.inInterior ? null
            : this.mathWorld.locationContent?.findInteractable?.(this.localPosition, this.yaw);
        if (intersects.length > 0 || nearby) {
            const interactable = nearby || this.findInteractableParent(intersects[0].object);

            if (interactable && interactable !== this.currentInteractable) {
                this.currentInteractable = interactable;
                const ud = interactable.userData;
                const verb = ud.interactionType || 'Interact';
                // "Read — Number Theory" is clearer than a bare verb; skip
                // the name when the verb already contains it.
                const label = ud.name && !verb.toLowerCase().includes(ud.name.toLowerCase())
                    ? `${verb} — ${ud.name}`
                    : verb;
                this.showInteractionPrompt(label);
            }
        } else {
            if (this.currentInteractable) {
                this.currentInteractable = null;
                this.hideInteractionPrompt();
                // Looking away from the landmark closes its info card.
                if (this.mathWorld) this.mathWorld.hideInfoCard();
            }
        }
    }

    findInteractableParent(object) {
        let current = object;
        while (current) {
            if (current.userData && current.userData.isInteractable) {
                return current;
            }
            current = current.parent;
        }
        return null;
    }

    showInteractionPrompt(text) {
        const promptText = this.interactionPrompt.querySelector('.prompt-text');
        if (promptText) promptText.textContent = text;
        this.interactionPrompt.classList.remove('hidden');
    }

    hideInteractionPrompt() {
        this.interactionPrompt.classList.add('hidden');
    }

    interact() {
        if (!this.currentInteractable) {
            if (this.mathWorld) this.mathWorld.hideInfoCard();
            return;
        }
        const ud = this.currentInteractable.userData;
        console.log(`Interacting with: ${ud.name || 'Unknown'}`);
        // Interior-scene transitions are handled by MathWorld (it owns
        // scene state, the interior group, and the player terrain fn).
        if (this.mathWorld) {
            if (ud.exitInterior) {
                this.mathWorld.exitInterior(ud.exitTo);
                return;
            }
            if (ud.interiorId) {
                this.mathWorld.enterInterior(ud.interiorId);
                return;
            }
        }
        if (ud.onInteract) {
            ud.onInteract();
            return;
        }
        // Default: every landmark can at least tell you about itself.
        if (this.mathWorld) this.mathWorld.toggleInfoCard(ud);
    }

    setPositionOnGround(x, y, z, preserveOrientation = false) {
        this.localPosition.set(x, y, z);
        this.velocity.set(0, 0, 0);
        if (!preserveOrientation) {
            this.yaw = Math.PI; // Face forward (negative Z)
            this.pitch = 0;
        }
        this.updateCamera();
    }

    // The terrain function must already refer to the destination. This avoids
    // a frame of falling or snapping when a location's origin is not at y=0.
    placeOnTerrain(x, z, preserveOrientation = false) {
        const place = this.mathWorld?.inInterior ? null : this.mathWorld?.locationContent;
        const height = place?.arrivalHeight ? place.arrivalHeight(x, z) : this.getGroundHeight(x, z);
        this.setPositionOnGround(x, (Number.isFinite(height) ? height : 0) + this.eyeHeight, z, preserveOrientation);
    }

    /** Moved up or down by the floor of an elevator. */
    carry(dy) {
        if (this.isFlying && !this.isGrounded) return;
        this.localPosition.y += dy;
        this.velocity.y = 0;
    }

    // Set yaw/pitch to match current camera orientation
    syncOrientationFromCamera() {
        // Extract yaw from camera's forward direction
        const forward = new THREE.Vector3(0, 0, -1);
        forward.applyQuaternion(this.camera.quaternion);
        this.yaw = Math.atan2(-forward.x, -forward.z);

        // Extract pitch
        this.pitch = Math.asin(-forward.y);
        this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    }

    setLocationGroup(group) {
        this.locationGroup = group;
        this.currentInteractable = null;
        this.hideInteractionPrompt();
        this.refreshSceneObjects();
    }

    setTerrainFunction(fn) {
        this.getTerrainHeight = fn;
    }

    enable() {
        this.enabled = true;
        this.velocity.set(0, 0, 0);
        this.isGrounded = true;
        console.log('Player enabled at:', this.localPosition);
    }

    disable() {
        this.enabled = false;
        this.drag = null;
        this.holdFly = false;
        Object.keys(this.keys).forEach(key => this.keys[key] = false);
    }
}
