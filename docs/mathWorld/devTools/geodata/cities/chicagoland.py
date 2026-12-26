"""Shared by the seven Chicago sections, Hyde Park to Evanston.

Heights are measured from the lake (176.4 m above sea level). Species are drawn from the mix of the
Chicago Region tree census where the map does not name one; they are not individual identifications."""
import json, math
import numpy as np

BROAD, OAK, MAPLE, CONIFER, PINE, BIRCH, SHRUB, WILLOW, SYC = 0, 1, 2, 4, 9, 10, 11, 12, 13
GENUS = {'acer': MAPLE, 'quercus': OAK, 'betula': BIRCH, 'populus': BIRCH, 'salix': WILLOW, 'platanus': SYC, 'pinus': PINE, 'picea': CONIFER,
         'abies': CONIFER, 'thuja': CONIFER, 'juniperus': CONIFER, 'taxodium': CONIFER, 'metasequoia': CONIFER, 'larix': CONIFER}
def dec(r): return np.cumsum(np.asarray(r).reshape(-1, 2), 0) / 10

def water(c, W):
    """The river, its slips and the inner harbors stand at the level of the lake."""
    for w in W:
        g = w['g']; k = w['k']
        if k in ('river', 'canal', 'harbour', 'lock') or (w.get('n') or '').startswith(('North Shore Channel', 'Chicago River')): w['level'] = .1
    return W

def imagery(c, a):
    """The 2025 photos were taken through blue haze. Stretch each channel between the darkest and brightest land."""
    land = a[::16, :int(a.shape[1] * .42):16].reshape(-1, 3); lo, hi = np.percentile(land, [1, 99], axis=0); to = np.array([[8, 18, 12], [228, 230, 220]], 'f4')
    lut = [np.clip(to[0, k] + (np.arange(256) - lo[k]) * (to[1, k] - to[0, k]) / (hi[k] - lo[k]), 0, 255).astype('u1') for k in range(3)]
    out = np.empty_like(a)
    for j in range(0, a.shape[0], 1024):                      # in strips, to keep memory small
        r, g, b = (lut[k][a[j:j+1024, :, k]].astype('f4') for k in range(3)); v = np.maximum(r, g)
        # Shade under trees is skylight blue; paint it as dim grass and earth. Lawns lean a little warmer.
        w = np.clip((125 - v) / 60, 0, 1); y = 46 + v * .66; r += (y * .86 - r) * w; g += (y - g) * w; b += (y * .62 - b) * w
        d = np.clip(g - r, 0, 60); r += .3 * d; b -= .45 * np.clip(np.minimum(g - r, b), 0, 60) * (g > b)
        for k, q in enumerate((r, g, b)): out[j:j+1024, :, k] = np.clip(q, 0, 255)
    return out

def far_height(c, h):
    """One bad sample in the source raises a 300 m peak off 75th Street. The real land stays under 100 m above the lake."""
    from scipy import ndimage as ndi
    bad = h - c.cfg['datum'] > 110
    if not bad.any(): return h
    near = ndi.binary_dilation(bad, iterations=9); ring = ndi.binary_dilation(near, iterations=3) & ~near
    return np.where(near, np.minimum(h, np.median(h[ring])), h)

def far_image(c, a):
    """The distant photo is paler than the near one. Match their contrast so that the city does not end in snow."""
    v = a.astype('f4'); land = v[v.sum(2) > 60][::50]; lo, hi = np.percentile(land, [2, 99], axis=0); out = 5 + (v - lo) * 120 / (hi - lo); g = out.mean(2, keepdims=True)
    out = g + (out - g) * 1.35; r, b = out[..., 0], out[..., 2]
    # From afar the haze left roofs and lawns mauve. Blocks of brick and trees read as olive gray.
    dry = b < (r + out[..., 1]) * .62; out[..., 1] = np.where(dry, np.maximum(out[..., 1], r * .99), out[..., 1]); out[..., 2] = np.where(dry, np.minimum(b, r * .8), b); out = np.where(dry[..., None], out * .86, out)
    return np.where(v.sum(2, keepdims=True) > 30, np.clip(out, 0, 255), v).astype('u1')

def trees(c, T, ft):
    from scipy.spatial import cKDTree
    from shapely import STRtree, points
    from shapely.geometry import Polygon
    rng = np.random.default_rng(312); x, z, h = T['x'], T['z'], T['h']
    # Mapped street and park trees keep their places; the nearest canopy peak lends its height.
    P = [(t['x'] / 10, t['z'] / 10, GENUS.get((t.get('g') or '').lower().split(' ')[0], CONIFER if t.get('lt') == 'needleleaved' else -1)) for t in ft['points'] if t['k'] == 'tree']
    if P:
        P = np.array(P); d, near = cKDTree(P[:, :2]).query(np.c_[x, z], distance_upper_bound=4.5); hit = np.isfinite(d)
        ph = np.zeros(len(P)); np.maximum.at(ph, near[hit], h[hit]); ph = np.where(ph < 2.5, rng.uniform(4.5, 7.5, len(P)), ph)
        x, z, h, sp = np.r_[P[:, 0], x[~hit]], np.r_[P[:, 1], z[~hit]], np.r_[ph, h[~hit]], np.r_[P[:, 2], np.full((~hit).sum(), -1)].astype(int)
    else: sp = np.full(len(x), -1)
    # Canopy heights beside a tower are often its wall. Street trees there are cut to size, and tall "trees" without a name go.
    tall = [Polygon(dec(b['p'])).buffer(5) for b in ft['buildings'] if len(b['p']) >= 6 and b['t'] - b['y'] > 16]
    if tall:
        q = STRtree(tall).query(points(x, z), predicate='intersects')[0]; by = np.zeros(len(x), bool); by[q] = True
        drop = by & (h > 17) & (sp < 0); h = np.where(by & (h > 11), rng.uniform(6, 11, len(h)), h)
    else: drop = np.zeros(len(x), bool)
    r = rng.random(len(x)); mix = np.select([r < .3, r < .62, r < .78, r < .9, r < .95, r < .975], [MAPLE, BROAD, OAK, SYC, BIRCH, CONIFER], WILLOW)
    sp = np.where(sp < 0, np.where(h < 4, SHRUB, np.where(h > 16, rng.choice([OAK, BROAD, SYC, MAPLE], len(h), p=[.35, .3, .15, .2]), mix)), sp); k = ~drop
    return dict(x=x[k], z=z[k], h=h[k], sp=sp[k].astype('u1'), r=np.clip(1 + .2 * h[k], 1.3, 7.5))

def roads(c, R):
    """One deck per street: the lower levels of Wacker, Michigan and the Drive are left out."""
    for r in R:
        n = r.get('n') or ''
        if 'Lower ' in n: r['u'] = 1; r.pop('b', None)
    return R

# Lakeside Center is tagged in feet: a 31 m hall under a floating roof, not a 103 m tower. (roof underside or None, top)
HEIGHTS = {'w1025043590': (None, 27), 'w1025043591': (26, 31)}

def buildings(c, out):
    """Every 3D part learns which mapped building it belongs to, so that one tower gets one facade."""
    from shapely import STRtree
    from shapely.geometry import Polygon
    for b in out:
        if b['i'] in HEIGHTS:
            m, t = HEIGHTS[b['i']]; b['t'] = round(b['y'] + t, 2)
            if m: b['m'] = round(b['y'] + m, 2)
        # Canopies and awnings take their height from the tower beside them. Bring them down and leave the space below open.
        if b['k'] in ('roof', 'carport') and 'm' not in b:
            h = b['t'] - b['y']; tagged = (b.get('T') or {}).get('height')
            if h > 7 and not tagged and b['a'] < 900: h = 4.4
            b['t'] = round(b['y'] + h, 2); b['m'] = round(b['y'] + h - .45, 2)
    # A tower drawn over its podium often shares a wall with it. Set the smaller one back 20 cm so the two do not flicker.
    solid = [b for b in out if not b.get('hasParts') and not b.get('part') and not b.get('h') and b['k'] != 'roof' and len(b['p']) >= 6]
    G = [Polygon(dec(b['p'])).buffer(0) for b in solid]; A, B = STRtree(G).query(G, predicate='overlaps') if G else ([], []); A2, B2 = STRtree(G).query(G, predicate='within') if G else ([], []); inner = set()
    for i, j in [*zip(A, B), *zip(A2, B2)]:
        if i != j and G[i].area < G[j].area and G[i].intersection(G[j]).area > .4 * G[i].area: inner.add(int(i))
    for i in inner:
        q = G[i].buffer(-.2, join_style=2)
        if q.geom_type != 'Polygon' or q.area < .7 * G[i].area: continue
        r = np.round(np.asarray(q.exterior.coords)[:-1] * 10).astype(int); solid[i]['p'] = np.diff(r, axis=0, prepend=[[0, 0]]).ravel().tolist()
    whole = [b for b in out if b.get('hasParts')]
    if whole:
        G = [Polygon(dec(b['p'])).buffer(1) for b in whole]; t = STRtree(G)
        for b in out:
            if not b.get('part'): continue
            q = Polygon(dec(b['p'])).representative_point(); hit = [j for j in t.query(q) if G[j].contains(q)]
            if hit:
                w = whole[min(hit, key=lambda j: G[j].area)]; b['of'] = w['i']; T = {k: v for k, v in (w.get('T') or {}).items() if k in ('name', 'building:material', 'building:colour')}
                b['T'] = {**T, **(b.get('T') or {})}; b['use'] = w['k']; b['top'] = round(w['t'] - w['y'], 1)
    return out
