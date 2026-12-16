// Replay the generated SVG's absolute M/L commands at a simulated pen speed.
// The stroke order comes from V3. It has no per-point timestamps.
function replayHandwriting(svg, onFinish) {
  const paths = Array.from(svg.querySelectorAll('g > path'));
  const originals = paths.map(path => path.getAttribute('d'));
  const drawing = originals.join(' ');
  const segments = [];
  let distance = 0;
  let x = 0, y = 0;
  for (const match of drawing.matchAll(/([ML])([-\d.]+) ([-\d.]+)/g)) {
    const u = Number(match[2]), v = Number(match[3]);
    if (match[1] === 'M') {
      if (segments.length) distance += 16; // Short pause with the pen up.
    } else {
      const length = Math.hypot(u - x, v - y);
      if (length) {
        segments.push({x, y, dx: u - x, dy: v - y, start: distance, length, index: match.index});
        distance += length;
      }
    }
    x = u;
    y = v;
  }
  if (!segments.length) return null;

  const tip = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  tip.setAttribute('r', '4');
  tip.setAttribute('fill', '#db6a4f');
  tip.setAttribute('stroke', 'white');
  tip.setAttribute('stroke-width', '1');
  tip.setAttribute('visibility', 'hidden');
  svg.append(tip);
  // Keep pencil and dry-ink grain stationary while the path bounds grow.
  const grain = svg.querySelector('filter');
  if (grain) grain.setAttribute('filterUnits', 'userSpaceOnUse');
  for (const path of paths) path.setAttribute('d', '');

  const duration = Math.max(1250, Math.min(36000, distance * 1.7));
  let started, frameId, index = 0;
  function frame(now) {
    started ??= now;
    const position = distance * (now - started) / duration;
    if (now - started >= duration) return onFinish();
    while (index < segments.length - 1 && position >= segments[index].start + segments[index].length) index++;
    const segment = segments[index];
    const fraction = Math.max(0, (position - segment.start) / segment.length);
    const x = segment.x + fraction * segment.dx;
    const y = segment.y + fraction * segment.dy;
    const lifted = position < segment.start;
    const prefix = drawing.slice(0, segment.index);
    paths[0].setAttribute('d', lifted ? prefix : prefix + 'L' + x + ' ' + y);
    tip.setAttribute('cx', x);
    tip.setAttribute('cy', y);
    tip.setAttribute('visibility', lifted ? 'hidden' : 'visible');
    frameId = requestAnimationFrame(frame);
  }
  frameId = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(frameId);
    tip.remove();
    if (grain) grain.removeAttribute('filterUnits');
    paths.forEach((path, i) => path.setAttribute('d', originals[i]));
  };
}
