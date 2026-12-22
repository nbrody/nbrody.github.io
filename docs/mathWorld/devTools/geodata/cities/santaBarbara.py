"""Data corrections for Santa Barbara. The tree helpers are shared with islaVista.py.

Species come from evidence in this order: the tree's own OpenStreetMap tags (every palm in both areas is mapped
individually as family Arecaceae), then where it stands (street, creek, natural hillside, park), then its height.
A few species slots are reused for plants the engine has no name for; js/cities/santaBarbara/trees.js gives them
their looks: maple = Ficus, redwood = star pine, conifer = Italian cypress, birch = queen palm, pine = stone pine.
"""
import json
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Polygon

SP = {n: i for i, n in enumerate(['broadleaf', 'oak', 'ficus', 'starpine', 'italianCypress', 'cypress', 'eucalyptus', 'palmFan',
                                  'palmDate', 'pine', 'palmQueen', 'shrub', 'willow', 'sycamore', 'jacaranda', 'olive'])}
WASHINGTONIA, DATE, QUEEN = SP['palmFan'], SP['palmDate'], SP['palmQueen']
GENUS = {'ficus': 'ficus', 'quercus': 'oak', 'eucalyptus': 'eucalyptus', 'olea': 'olive', 'araucaria': 'starpine', 'platanus': 'sycamore',
         'hesperocyparis': 'cypress', 'schinus': 'willow', 'citrus': 'olive', 'jacaranda': 'jacaranda', 'pinus': 'pine', 'taxodium': 'sycamore',
         'magnolia': 'ficus', 'persea': 'ficus', 'banksia': 'olive'}


# ---------------------------------------------------------------- helpers shared with islaVista.py
def dec(p): return np.cumsum(np.asarray(p).reshape(-1, 2), 0) / 10

def grid_at(c, g, x, z, step=2):
    return g[np.clip(((z - c.z0) / step).astype(int), 0, g.shape[0] - 1), np.clip(((x - c.x0) / step).astype(int), 0, g.shape[1] - 1)]

def distance_to(c, shape, geoms, limit=60, step=2):
    """Distance in meters from every 2 m cell to the nearest of these lines or areas."""
    from rasterio import features
    from rasterio.transform import from_origin
    m = np.ones(shape, 'u1')
    if geoms: m = features.rasterize([(g, 0) for g in geoms], shape, fill=1, transform=__import__('affine').Affine(step, 0, c.x0, 0, step, c.z0), all_touched=True)
    return np.minimum(ndi.distance_transform_edt(m) * step, limit)

def osm_trees(c):
    """Mapped trees with their tags: arrays x, z, height tag (nan), kind."""
    seen, out = set(), []
    for e in json.loads((c.cache / 'osm_points.json').read_text())['elements']:
        t = e.get('tags', {})
        if t.get('natural') != 'tree' or e['id'] in seen: continue
        seen.add(e['id']); x, z = c.xz(e['lat'], e['lon'])
        if not (c.x0 + 2 < x < c.x1 - 2 and c.z0 + 2 < z < c.z1 - 2): continue
        g = (t.get('genus') or t.get('species') or t.get('taxon') or '').lower().split(' ')[0]; fam = t.get('taxon:family', '')
        kind = 'jubaea' if g == 'jubaea' or 'phoenix' in g else 'royal' if g == 'roystonea' else 'palm' if fam.startswith('Areca') or g == 'arecaceae' else GENUS.get(g) or ('needle' if t.get('leaf_type') == 'needleleaved' else 'leaf')
        try: h = float(str(t.get('height', 'nan')).split()[0]) * (.3048 if 'ft' in t.get('height', '') else 1)
        except ValueError: h = float('nan')
        out.append((x, z, h, kind, t.get('denotation') or ''))
    return out

def palms(c, chm, rng, tall):
    """Every mapped palm. `tall(x, z, avenue)` says where the slender Mexican fan palms of the avenues stand."""
    P = [t for t in osm_trees(c) if t[3] in ('palm', 'royal', 'jubaea')]
    top = ndi.maximum_filter(chm, 5); high = ndi.uniform_filter((chm > 5).astype('f4'), 5)
    x, z = np.array([t[0] for t in P]), np.array([t[1] for t in P]); m = grid_at(c, top, x, z); wide = grid_at(c, high, x, z); h = np.zeros(len(P)); sp = np.zeros(len(P), 'u1')
    for i, (px, pz, tag, kind, den) in enumerate(P):
        u, v = rng.random(2); fan = tall(px, pz, den == 'avenue')
        if kind == 'jubaea': sp[i], h[i] = DATE, max(m[i], 9 + 4 * u)
        elif kind == 'royal': sp[i], h[i] = QUEEN, max(m[i] * 1.05, 11 + 3 * u)
        elif fan: sp[i], h[i] = WASHINGTONIA, np.clip(max(m[i] * 1.12, 15 + 8 * u), 12, 29)          # canopy models miss most of a thin crown
        else:
            w = wide[i] > .4 and 6 < m[i] < 17                                                      # a broad solid crown is a Canary Island date palm
            sp[i] = DATE if w and v < .75 else WASHINGTONIA if m[i] > 12 or v < .45 else QUEEN
            h[i] = np.clip(m[i] * 1.08, 5.5 + 5 * u, 27)
        if tag == tag and 3 < tag < 35: h[i] = tag if den != 'avenue' else max(tag, h[i])
    return x, z, h, sp

def scatter(rng, polys, spacing, hmin, hmax):
    """Low shrubs over natural areas."""
    from shapely import contains_xy
    X, Z = [], []
    for g in polys:
        a, b, q, d = g.bounds; n = int(g.area / spacing ** 2)
        if n < 1: continue
        x, z = rng.uniform(a, q, n * 3), rng.uniform(b, d, n * 3); k = contains_xy(g, x, z); X.append(x[k][:n]); Z.append(z[k][:n])
    x, z = (np.concatenate(X), np.concatenate(Z)) if X else (np.zeros(0), np.zeros(0)); return x, z, rng.uniform(hmin, hmax, len(x))

def join(T, x, z, h, sp, r=None):
    x = np.asarray(x, float); h = np.asarray(h, float); sp = np.broadcast_to(np.asarray(sp, 'u1'), x.shape)
    r = np.clip(.9 + .17 * h, .6, 7) if r is None else r; return {k: np.r_[T[k], v] for k, v in dict(x=x, z=np.asarray(z, float), h=h, sp=sp, r=r).items()}

def drop_near(T, x, z, d):
    if not len(x): return T
    k = cKDTree(np.c_[x, z]).query(np.c_[T['x'], T['z']], distance_upper_bound=d)[0] > d; return {a: b[k] for a, b in T.items()}

def tag_nearby(T, trees, reach=4.5):
    """Give the measured tree nearest to a tagged one its species; add mapped trees that the canopy data missed."""
    kd = cKDTree(np.c_[T['x'], T['z']]); add = []
    for x, z, h, k, _ in trees:
        if k in ('palm', 'royal', 'jubaea'): continue
        d, i = kd.query((x, z)); s = SP.get('pine' if k == 'needle' else k)
        if d < reach:
            if s is not None: T['sp'][i] = s
        else: add.append((x, z, h if h == h else 5.2, s if s is not None else SP['broadleaf']))
    if add: a = np.array(add); T = join(T, a[:, 0], a[:, 1], a[:, 2], a[:, 3].astype('u1'))
    return T

def pick(rng, n, mix):
    k = np.array([SP[a] for a in mix], 'u1'); p = np.array(list(mix.values()), float); return k[rng.choice(len(k), n, p=p / p.sum())]

def size_mix(h, rng, low, mid, high):
    """Species by height class: below 7 m, 7 to 15 m, above."""
    n = len(h); a, b, c = pick(rng, n, low), pick(rng, n, mid), pick(rng, n, high); return np.where(h < 7, a, np.where(h < 15, b, c)).astype('u1')


# ---------------------------------------------------------------- terrain
def level(c, h, lat, lon, heading, box, y, how='min', blend=6):
    """Cap (min), fill (max) or set the ground inside a rectangle of a landmark's frame [x0, x1, z0, z1], easing out over `blend` meters."""
    ox, oz = c.xz(lat, lon); a = np.radians(heading); X, Z = np.meshgrid(c.x0 + np.arange(h.shape[1]) * c.cell - ox, c.z0 + np.arange(h.shape[0]) * c.cell - oz)
    u, v = X * np.cos(a) + Z * np.sin(a), -X * np.sin(a) + Z * np.cos(a); d = np.hypot(np.maximum(0, np.maximum(box[0] - u, u - box[1])), np.maximum(0, np.maximum(box[2] - v, v - box[3])))
    t = np.clip(1 - d / blend, 0, 1); t = t * t * (3 - 2 * t); goal = np.minimum(h, y) if how == 'min' else np.maximum(h, y) if how == 'max' else np.full_like(h, y); return h + (goal - h) * t


# ---------------------------------------------------------------- Santa Barbara
MISSION = (34.43838, -119.713071, 309.3)

def terrain(c, h):
    """The lidar surface climbs over the Mission's steps and corridor; the authored model supplies those."""
    h = level(c, h, *MISSION, (-12, 12, -4, 9), 99.8, blend=4); return level(c, h, *MISSION, (-98, -13, -9, .5), 99.55, blend=3)

STATE = np.array([[860, 980], [-.7506, -.6608]])          # foot of State Street, and its direction uptown

def street_frame(x, z):
    """u: meters up State Street from Cabrillo Boulevard; v: meters to the northeast of State Street."""
    dx, dz = x - STATE[0, 0], z - STATE[0, 1]; a, b = STATE[1]; return dx * a + dz * b, -dx * b + dz * a

def trees(c, T, ft):
    rng = np.random.default_rng(1782); chm = np.load(c.cache / 'chm.npy').astype('f4'); dtm = np.load(c.cache / 'height.npy'); S = chm.shape
    gz, gx = np.gradient(ndi.gaussian_filter(dtm, 3), c.cell); slope = np.hypot(gx, gz)
    drive = [LineString(dec(r['p'])) for r in ft['roads'] if r['c'] in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'pedestrian') and len(r['p']) >= 4]
    creek = [LineString(dec(l['p'])) for l in ft['lines'] if l['k'] == 'stream' and len(l['p']) >= 4 and not l.get('u') and 'Creek' in (l.get('n') or '')]
    wild = [Polygon(dec(a['p'])).buffer(0) for a in ft['areas'] if a['k'] in ('scrub', 'wood', 'forest') and len(a['p']) >= 6]
    fairway = [Polygon(dec(a['p'])).buffer(0) for a in ft['areas'] if a['k'] in ('golf_course',) and len(a['p']) >= 6]
    dS, dC, dW, dG = (distance_to(c, S, g) for g in (drive, creek, wild, fairway))

    # Palms first: they are mapped one by one, so canopy peaks at the same spots are theirs.
    tall = lambda x, z, avenue: avenue or (z > 300 and x > 300 and abs(street_frame(x, z)[1]) < 2600 and grid_at(c, dS, np.array([x]), np.array([z]))[0] < 14)
    px, pz, ph, ps = palms(c, chm, rng, tall); T = drop_near(T, px, pz, 3.4)

    x, z, h = T['x'], T['z'], T['h']; n = len(x); st, ck, wl, gf = (grid_at(c, g, x, z) for g in (dS, dC, dW, dG)); sl = grid_at(c, slope, x, z, c.cell); y = grid_at(c, dtm, x, z, c.cell); u, v = street_frame(x, z)
    sp = size_mix(h, rng, dict(broadleaf=3, oak=2, olive=2, ficus=1.5, jacaranda=.25, italianCypress=.6, willow=.4), dict(broadleaf=2.4, oak=3.4, ficus=1.4, jacaranda=.35, willow=.6, eucalyptus=.6, italianCypress=.5, pine=.7, starpine=.12), dict(eucalyptus=4.4, oak=1.4, pine=2.4, sycamore=.7, starpine=.7, cypress=.7, broadleaf=.7))
    def put(m, s): sp[m] = s[m] if isinstance(s, np.ndarray) else SP[s]
    town = (np.abs(v) < 420) & (u > 0) & (u < 2300)
    put(town, size_mix(h, rng, dict(ficus=3, olive=2, jacaranda=.7, broadleaf=2.4), dict(ficus=3, jacaranda=.9, broadleaf=2.4, oak=1.3, sycamore=.5), dict(eucalyptus=1.6, pine=2, ficus=2, starpine=1, sycamore=1)))
    put((st < 9) & ~town, size_mix(h, rng, dict(broadleaf=3, ficus=2, jacaranda=.7, olive=1.4), dict(broadleaf=2.6, jacaranda=.8, ficus=2, oak=2, sycamore=.7), dict(eucalyptus=2.4, pine=2, sycamore=1, ficus=1.4)))
    hill = (sl > .16) & (h < 15); put(hill, pick(rng, n, dict(oak=6.4, broadleaf=1.3, olive=1.1, eucalyptus=.6, pine=.3, italianCypress=.35)))
    put((wl < 3) & (h < 15), pick(rng, n, dict(oak=8, willow=1.2, broadleaf=.8)))
    mesa = (z > 1200) & (x < 100) & (h > 8); put(mesa, pick(rng, n, dict(eucalyptus=5, cypress=2.4, pine=1.6, oak=1)))                      # windswept eucalyptus and cypress on the bluffs
    put((gf < 2) & (h > 7), pick(rng, n, dict(eucalyptus=3, pine=2.4, cypress=1.6, oak=2)))
    put((ck < 26) & (h > 6), pick(rng, n, dict(sycamore=6, oak=3, willow=1.6, eucalyptus=.4))); put((ck < 14) & (h <= 6), pick(rng, n, dict(willow=5, oak=2, shrub=2)))
    rocky = np.hypot(x + 1196, z + 2411) < 260; put(rocky & (h > 4), pick(rng, n, dict(oak=8, sycamore=2)))
    refuge = np.hypot(x - 3442, z - 37) < 420; put(refuge & (h > 7), pick(rng, n, dict(eucalyptus=5, cypress=2, pine=1, willow=1.4)))
    tallest = (h > 22) & (rng.random(n) < .8); put(tallest & (ck > 20), 'eucalyptus')

    # East Anapamu Street, 300 to 800 blocks: the Doremus stone pines (city landmark, planted from seed around 1908).
    a, b = np.array([-431., -450.]), np.array([339., -1321.]); d = b - a; L = np.hypot(*d); d /= L; s = (x - a[0]) * d[0] + (z - a[1]) * d[1]; off = -(x - a[0]) * d[1] + (z - a[1]) * d[0]
    row = (s > 60) & (s < L) & (np.abs(off) < 11); put(row & (h > 5), 'pine'); T['sp'] = sp; T['h'] = np.where(row & (h > 5), np.maximum(h, 13), h)
    kd = cKDTree(np.c_[x[row], z[row]]) if row.any() else None; add = []
    for k in np.arange(75, L - 10, 15.5):
        for side in (-1, 1):
            q = a + d * (k + side * 3) + np.array([-d[1], d[0]]) * side * 6.6
            if rng.random() < .72 and (kd is None or kd.query(q)[0] > 9): add.append((*q, rng.uniform(13, 19)))
    if add: q = np.array(add); T = join(T, q[:, 0], q[:, 1], q[:, 2], SP['pine'])

    T = tag_nearby(T, osm_trees(c)); T = join(T, px, pz, ph, ps)
    # The Moreton Bay Fig is an authored model: clear everything under its 50 m crown.
    fx, fz = c.xz(34.4136443, -119.6940334); T = drop_near(T, np.array([fx]), np.array([fz]), 27)
    # Coastal scrub and chaparral between the trees, as in the mapped natural areas.
    sx, sz, sh = scatter(rng, wild, 10, 1.0, 2.6); T = join(T, sx, sz, sh, SP['shrub'], np.clip(sh * .9, .6, 3)); return T


# ---------------------------------------------------------------- buildings over water
DECK = 5.3
WHARF = {'w1461670784', 'w1461669323', 'w1461669943', 'w1461670399', 'w1461670569', 'w1461670711', 'w1460947369', 'w1461325785', 'w1461659817', 'w1461671226', 'w1461671450', 'w1461671465'}
FLOATING = {'w160250663': .7, 'w438517156': 2.6, 'w866500902': 3.2, 'w866817332': 3.2, 'w866817333': 3.2}

def buildings(c, out):
    """Ground under a pier is the seabed: stand those buildings on their deck instead."""
    for b in out:
        y = DECK if b['i'] in WHARF else FLOATING.get(b['i'])
        if y is not None: b['t'] = round(b['t'] - b['y'] + y - (1.5 if b['i'] in WHARF else 0), 1); b['y'] = y
    return out
