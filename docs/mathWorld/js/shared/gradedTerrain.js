/** Helpers for combining regional elevation with deliberately graded scenes. */
export function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

// Distance to a protected rectangular footprint, zero within the rectangle.
export function distanceToRect(x, z, minX, maxX, minZ, maxZ) {
    return Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));
}

/**
 * Regional elevations are relative to the location's original elevation.
 * Existing authored grading dominates protected gameplay spaces, while the
 * regional surface takes over naturally near the edge of the local patch.
 * A missing/non-finite sample returns the authored value. The callback can
 * itself use a procedural fallback where measured coverage is unavailable.
 */
export function gradedHeight(authored, regional, x, z, localWeight, size, margin, edgeStrength = 1) {
    if (typeof regional !== 'function') return authored;
    const sample = regional(x, z);
    if (!Number.isFinite(sample)) return authored;
    const edgeDistance = Math.min(size / 2 - Math.abs(x), size / 2 - Math.abs(z));
    const edgeWeight = (1 - smoothstep(0, margin, edgeDistance)) * edgeStrength;
    const weight = Math.max(Math.max(0, Math.min(1, localWeight)), edgeWeight);
    return authored * (1 - weight) + sample * weight;
}

/**
 * Interpolate the same triangle that THREE.PlaneGeometry renders. A bilinear
 * surface can differ materially from the rendered pair of triangles.
 */
export function heightOnGrid(attribute, size, resolution, x, z) {
    const half = size / 2;
    if (!attribute || x < -half || x > half || z < -half || z > half) return null;
    const gx = (x + half) / size * resolution, gz = (z + half) / size * resolution;
    const ix = Math.min(resolution - 1, Math.floor(gx)), iz = Math.min(resolution - 1, Math.floor(gz));
    const fx = gx - ix, fz = gz - iz, row = resolution + 1;
    const a = attribute.getZ(iz * row + ix), b = attribute.getZ((iz + 1) * row + ix);
    const d = attribute.getZ(iz * row + ix + 1), c = attribute.getZ((iz + 1) * row + ix + 1);
    return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz :
        c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}
