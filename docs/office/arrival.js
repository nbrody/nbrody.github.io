// Runs in MathWorld's window, using its Three.js instance and library coordinates.
import * as THREE from 'three';
import { officeSite as site, L4, monitor } from '../mathWorld/js/cities/santaCruz/mchenry/plan.js';
import { plainMaterial } from '../mathWorld/js/city/depth.js';

const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
function point(u, h, v) {
  const [x, z] = site.at(u, v);
  return new THREE.Vector3(x, site.y + L4 + h, z);
}

window.arrive = async (canvas, reveal, returnHome) => {
  const deadline = performance.now() + 90000;
  while (!document.querySelector('#loading-screen').classList.contains('hidden')) {
    if (!document.querySelector('#loading-retry').classList.contains('hidden') ||
        performance.now() > deadline) throw Error('MathWorld failed to start');
    await tick();
  }
  const game = window.mathWorld;
  const { camera, player, locationContent, locationGroup } = game;
  if (game.currentLocationId !== 'mchenryLibrary') throw Error('McHenry unavailable');
  game.startScreen.classList.add('hidden');

  // Fit the captured viewport within the blue display in fourthFloor.js.
  const aspect = canvas.width / canvas.height;
  const height = Math.min(.30, .57 / aspect);
  // Letterbox narrow screens so the page stays undistorted on the wide monitor.
  const display = document.createElement('canvas');
  display.width = Math.min(2048, Math.ceil(canvas.width * .30 / height));
  display.height = Math.round(display.width * .30 / .57);
  const ctx = display.getContext('2d');
  ctx.fillStyle = '#15191f';
  ctx.fillRect(0, 0, display.width, display.height);
  const h = height / .30 * display.height;
  ctx.drawImage(canvas, (display.width - h * aspect) / 2, (display.height - h) / 2, h * aspect, h);
  const texture = new THREE.CanvasTexture(display);
  texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.572, .302),
    plainMaterial(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })));
  screen.position.copy(point(monitor.u, monitor.h, monitor.v));
  screen.rotation.y = site.rot;
  screen.userData.noCollision = true;
  locationContent.world.root.add(screen);
  locationContent.monitor = screen;

  const end = point(7.96, 1.72, 3.85);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Start the clock after the first render, including shader compilation.
  let progress = reduced ? 1 : 0;
  let firstFrame;
  do {
    const now = await tick();
    if (firstFrame !== undefined) progress = Math.min(1, (now - firstFrame) / 2200);
    const t = progress * progress * (3 - 2 * progress);
    // Exponential distance keeps the first few inches of the pullback slow.
    const start = height / (2 * Math.tan(camera.fov * Math.PI / 360));
    const distance = start * Math.pow((3.85 - monitor.v) / start, t);
    camera.position.copy(point(monitor.u + (7.96 - monitor.u) * t * t, monitor.h + (1.72 - monitor.h) * t * t,
      monitor.v + distance));
    // In portrait keep the monitor clear of the right-hand touch controls.
    const wide = THREE.MathUtils.smoothstep(camera.aspect, .5, 1.45);
    camera.lookAt(point(monitor.u - (.10 + 1.22 * wide) * t * t,
      monitor.h + .36 * wide * t * t, monitor.v));
    locationContent.update(0, game.clock.elapsedTime, camera.position, camera);
    if (camera.near > distance * .8) {
      camera.near = distance * .5;
      camera.updateProjectionMatrix();
    }
    if (firstFrame === undefined) {
      game.renderer.render(game.scene, camera);
      reveal();
      locationContent.prepareHall?.();
      firstFrame = performance.now();
    }
  } while (progress < 1);

  // beginPlay repositions the player and resets the camera.
  const pitch = Math.asin(camera.getWorldDirection(new THREE.Vector3()).y);
  game.beginPlay({ requestLock: false });
  game.controlsHint.classList.add('hidden');
  player.pitch = pitch;
  const local = end.sub(locationGroup.position);
  player.setPositionOnGround(local.x, local.y, local.z, true);
  if (game.mobileControls.isTouch()) game.mobileControls.enable();
  game.showLocation('McHenry Library · 4167');
  connectMonitor(game, screen, height, reduced, returnHome);
};

// Only intercept a nearby display hit. All other clicks still control MathWorld.
function connectMonitor(game, screen, height, reduced, returnHome) {
  const { camera, canvas, renderer, player, mobileControls, locationContent } = game;
  const ray = new THREE.Raycaster();
  const center = screen.position;
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(screen.quaternion);
  function hit(x, y) {
    if (!game.isRunning || game.isPaused || game.atlas.isActive || game.inInterior ||
        screen.parent !== game.locationContent?.world?.root || game.vr.active ||
        camera.position.distanceTo(center) > 2.5) return false;
    const rect = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2();
    if (document.pointerLockElement !== canvas) {
      pointer.set(2 * (x - rect.left) / rect.width - 1, 1 - 2 * (y - rect.top) / rect.height);
    }
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(screen, false).length > 0;
  }

  canvas.addEventListener('click', event => {
    if (player.dragged || !hit(event.clientX, event.clientY)) return;
    event.stopImmediatePropagation();
    zoomHome();
  }, true);

  // The touch look zone consumes taps before the canvas gets a click.
  mobileControls.lookZone?.addEventListener('touchend', event => {
    const tap = mobileControls.look.tap;
    const touch = Array.from(event.changedTouches).find(t => t.identifier === mobileControls.lookTouchId);
    if (tap && touch && performance.now() - tap.at < 300 &&
        Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) < 14 && hit(tap.x, tap.y)) {
      mobileControls.look.tap = null;
      zoomHome();
    }
  }, true);

  async function zoomHome() {
    game.isRunning = false;
    renderer.setAnimationLoop(null);
    player.disable();
    if (document.pointerLockElement) document.exitPointerLock();
    if (reduced) returnHome();
    else {
      game.uiOverlay.style.display = 'none';
      mobileControls.disable();
      const from = camera.position.clone();
      const orientation = camera.quaternion.clone();
      const depth = from.clone().sub(center).dot(normal);
      const target = height / (2 * Math.tan(camera.fov * Math.PI / 360));
      // Straighten the view early so the page fills the frame squarely.
      const start = await tick();
      let progress = 0;
      while (progress < 1) {
        progress = Math.min(1, ((await tick()) - start) / 1900);
        const t = progress * progress * (3 - 2 * progress);
        const align = 1 - (1 - t) ** 3;
        const distance = depth * (target / depth) ** t;
        camera.position.lerpVectors(from, center, align)
          .addScaledVector(normal, distance - depth * (1 - align));
        camera.quaternion.slerpQuaternions(orientation, screen.quaternion, align);
        camera.near = Math.min(.1, distance * .4);
        camera.updateProjectionMatrix();
        renderer.render(game.scene, camera);
      }
      returnHome();
    }
  }
}
