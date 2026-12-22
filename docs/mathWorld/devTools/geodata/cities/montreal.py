"""Montréal corrections: curbs from the mapped sidewalks, street trees at their surveyed trunks, species by setting."""
import json, math
import numpy as np
from shapely import STRtree, contains_xy
from shapely.geometry import LineString, Polygon

DRIVE = {'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'}
SIDEWALK = 2.1                                             # meters, the usual concrete walk in the central boroughs


def _dec(r): return np.cumsum(np.asarray(r).reshape(-1, 2), 0) / 10


# ---------------------------------------------------------------- ground
def _local(gx, gz, x, z, heading):
    """Landmark coordinates (x right, z toward the viewer who looks along `heading`) of grid points."""
    a = math.radians(heading); return (gx - x) * math.cos(a) + (gz - z) * math.sin(a), -((gx - x) * math.sin(a) - (gz - z) * math.cos(a))

def terrain(c, h):
    """The lidar ground runs over the crypt terrace and stairs of Saint Joseph's Oratory; put it back under the masonry."""
    gx, gz = np.meshgrid(c.x0 + np.arange(h.shape[1]) * c.cell, c.z0 + np.arange(h.shape[0]) * c.cell); x, z = _local(gx, gz, -4634, 1426, 124.5)
    m = (np.abs(x) < 38) & (z > 62) & (z < 120); h[m] = np.minimum(h[m], 136.2)
    m = (np.abs(x) < 14) & (z >= 120) & (z < 204); h[m] = np.minimum(h[m], 136.2 - (z[m] - 116) / 90 * 18.6)
    return h


# ---------------------------------------------------------------- streets
def roads(c, rs):
    """OSM rarely gives street widths here, but nearly every sidewalk is drawn. The curb lies half a walk inside it."""
    walks = [LineString(_dec(r['p'])) for r in rs if r.get('f') == 'sidewalk' and len(r['p']) >= 4]; tree = STRtree(walks); n = 0
    for r in rs:
        if r['c'] not in DRIVE or r.get('b') or r.get('u') or len(r['p']) < 4: continue
        L = LineString(_dec(r['p'])); side = {1: [], -1: []}
        if L.length < 10: continue
        for s in np.arange(5, L.length - 3, 8):
            a, b = L.interpolate(s - 1), L.interpolate(s + 1); ux, uz = (b.x - a.x) / 2, (b.y - a.y) / 2; x, z = (a.x + b.x) / 2, (a.y + b.y) / 2
            for k in side:
                ray = LineString([(x, z), (x - uz * k * 16, z + ux * k * 16)]); hit = [walks[i].intersection(ray) for i in tree.query(ray)]
                d = [q.distance(L.interpolate(s)) for q in hit if not q.is_empty]
                if d: side[k].append(min(d))
        need = max(1, L.length / 30); d = [float(np.median(v)) for v in side.values() if len(v) >= need]
        if not d: continue
        w = 2 * min(d) - SIDEWALK + .1; lanes = r.get('l', 1); lo = max(4.4, 2.7 * lanes)
        if lo <= w <= max(26, r['w'] * 1.8): r['w'] = round(w, 1); n += 1
    print('  street widths taken from sidewalks:', n)
    return rs


# ---------------------------------------------------------------- trees
def _areas(ft, test): return [Polygon(_dec(a['p'])) for a in ft['areas'] if len(a['p']) >= 6 and test(a)]

CLEAR = [(-2398, -458, -2350, -492, 17), (-2173, -1153, -2130, -1182, 19), (-2329, 136, -2300, 168, 24), (-4720, 1366, -4830, 1290, 14), (-987, -1385, -984, -1373, 7)]  # x0, z0, x1, z1, radius

def trees(c, T, ft):
    rng = np.random.default_rng(1642); x, z, h = T['x'], T['z'], T['h']
    cls = np.load(c.cache / 'classes.npy', mmap_mode='r')     # 0.5 m; 13 = tree crown, 10 = low plants, 11 = roof
    chm = np.nan_to_num(np.load(c.cache / 'dsm.npy') - np.load(c.cache / 'dtm2.npy')).clip(0, 60)
    def klass(x, z): return cls[np.clip(((z - c.z0) * 2).astype(int), 0, cls.shape[0] - 1), np.clip(((x - c.x0) * 2).astype(int), 0, cls.shape[1] - 1)]
    def lidar(x, z): return chm[np.clip(np.round((z - c.z0) / 2).astype(int), 0, chm.shape[0] - 1), np.clip(np.round((x - c.x0) / 2).astype(int), 0, chm.shape[1] - 1)]
    crown = np.zeros(len(x), bool)
    for dx, dz in ((0, 0), (1.2, 0), (-1.2, 0), (0, 1.2), (0, -1.2)): crown |= klass(x + dx, z + dz) == 13
    k0 = klass(x, z); surveyed = k0 > 0; keep = crown | ~surveyed      # canopy heights that are not crowns: facades, masts, cranes, bridge steel
    # Buildings, for telling a tree's own height from the wall behind it
    bs = [(Polygon(_dec(b['p'])), b['t'] - b['y']) for b in ft['buildings'] if len(b['p']) >= 6 and b['t'] - b['y'] > 13]; bt = STRtree([b[0].buffer(4.5) for b in bs]); bh = np.array([b[1] for b in bs])
    def wall(x, z):
        out = np.zeros(len(x)); q = bt.query(np.array([__import__('shapely').Point(a, b) for a, b in zip(x, z)], dtype=object), predicate='intersects')
        np.maximum.at(out, q[0], bh[q[1]]); return out
    # Mapped street and park trees: their trunks are surveyed, so the nearest canopy peak moves onto them.
    P = np.array([(t['x'] / 10, t['z'] / 10, t.get('lt') == 'needleleaved') for t in ft['points'] if t['k'] == 'tree']); px, pz = P[:, 0], P[:, 1]
    from scipy.spatial import cKDTree
    kd = cKDTree(np.c_[px, pz]); d, near = kd.query(np.c_[x, z], distance_upper_bound=4.2); taken = np.isfinite(d); best = {}
    for i in np.nonzero(taken & keep)[0]:
        q = near[i]
        if q not in best or h[i] > h[best[q]]: best[q] = i
    ph = np.array([h[best[i]] if i in best else 0 for i in range(len(px))]); lh = lidar(px, pz); ph = np.where(ph < 1, np.where((lh > 3) & (lh < 22), lh, rng.uniform(4.2, 7, len(px))), ph)
    keep &= ~taken
    w = wall(px, pz); ph = np.where((w > 0) & (ph > np.minimum(13, w * .7)), rng.uniform(6.5, 11, len(px)), ph)
    w = wall(x[keep], z[keep]); hk = h[keep]; hk = np.where((w > 0) & (hk > np.minimum(14, w * .7)), rng.uniform(6, 11, len(hk)), hk)
    X, Z, H = np.r_[px, x[keep]], np.r_[pz, z[keep]], np.r_[ph, hk]; mapped = np.r_[np.ones(len(px), bool), np.zeros(keep.sum(), bool)]; needle = np.r_[P[:, 2] > 0, np.zeros(keep.sum(), bool)]
    H = np.minimum(H, 27 + rng.uniform(-2, 2, len(H)))
    # Clearings: around the cross and down its slope toward the city, and in front of the monuments
    open_ = np.zeros(len(X), bool)
    for ax, az, bx, bz, r in CLEAR: t = np.clip(((X - ax) * (bx - ax) + (Z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); open_ |= np.hypot(X - ax - t * (bx - ax), Z - az - t * (bz - az)) < r
    X, Z, H, mapped, needle = X[~open_], Z[~open_], H[~open_], mapped[~open_], needle[~open_]
    # The mountain and the wooded parks
    wood = np.zeros(len(X), bool); hill = np.zeros(len(X), bool)
    for a in _areas(ft, lambda a: a['k'] in ('wood', 'forest')): wood |= contains_xy(a, X, Z)
    for a in _areas(ft, lambda a: a['a'] > 150000 and a['k'] in ('park', 'cemetery', 'wood') and _dec(a['p'])[:, 0].mean() < -1300): hill |= contains_xy(a, X, Z)
    park = np.zeros(len(X), bool)
    for a in _areas(ft, lambda a: a['k'] in ('park', 'garden', 'cemetery')): park |= contains_xy(a, X, Z)
    isle = (X > 1250) & (Z > -2200)
    # Streets are planted in runs of one species, so the choice is made per 45 m block and then loosened.
    S = {n: i for i, n in enumerate(c.species if hasattr(c, 'species') else ('broadleaf', 'oak', 'maple', 'redwood', 'conifer', 'cypress', 'eucalyptus', 'palmFan', 'palmDate', 'pine', 'birch', 'shrub', 'willow', 'sycamore', 'jacaranda', 'olive'))}
    # Slots without a Montréal tree are reused; js/cities/montreal/trees.js gives them their look:
    # jacaranda = sugar maple in fall color, olive = red maple in fall color, eucalyptus = ash and elm turning gold, sycamore = honey locust
    names = ['maple', 'broadleaf', 'sycamore', 'eucalyptus', 'jacaranda', 'olive', 'oak', 'birch', 'conifer', 'pine', 'willow']
    mix = {'street': [.40, .33, .12, .07, .04, .015, .01, .005, .01, 0, 0], 'center': [.18, .27, .42, .08, .03, .01, .005, 0, .005, 0, 0],
           'park': [.33, .28, .06, .09, .08, .03, .05, .03, .035, .015, 0], 'hill': [.32, .12, 0, .09, .16, .05, .20, .035, .02, .005, 0], 'isle': [.24, .34, .03, .11, .06, .03, .06, .02, .03, .02, .06]}
    center = (np.abs((X + 700) * .56 + (Z - 100) * -.83) < 1e9) & (X > -1900) & (X < 400) & (Z > -1300) & (Z < 1500) & ~park
    kind = np.where(isle, 'isle', np.where(hill, 'hill', np.where(park | wood, 'park', np.where(center, 'center', 'street'))))
    bx, bz = (X // 45).astype(int), (Z // 45).astype(int); block = ((np.sin(bx * 127.1 + bz * 311.7) * 43758.5453) % 1); u = np.where((rng.random(len(X)) < .62) & np.isin(kind, ['street', 'center']), block, rng.random(len(X)))
    sp = np.zeros(len(X), 'u1')
    for k, p in mix.items():
        m = kind == k; sp[m] = np.array([S[n] for n in names])[np.minimum(len(names) - 1, np.searchsorted(np.cumsum(np.array(p) / sum(p)), u[m]))]
    sp[needle] = S['conifer']; sp[(H < 3.4) & ~mapped] = S['shrub']
    # Keep every mapped tree and every tree in the open; thin only the closed canopy of the woods.
    cap = c.cfg.get('treeCap', 260000); n = len(X)
    if n > cap:
        thin = np.nonzero((hill | wood | isle) & ~mapped)[0]; drop = rng.permutation(thin)[:n - cap]; ok = np.ones(n, bool); ok[drop] = False; X, Z, H, sp, mapped = X[ok], Z[ok], H[ok], sp[ok], mapped[ok]
    print(f'  trees: {len(x)} canopy peaks, {(~crown & surveyed).sum()} rejected, {len(px)} mapped, {n} total, {len(X)} kept')
    return dict(x=X, z=Z, h=H, sp=sp, r=np.clip(1.0 + .19 * H, 1.3, 6.5))
