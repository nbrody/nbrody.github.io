"""Santa Cruz corrections: the arch at Natural Bridges, seasonal and floating footprints, and tree species by habitat.

Species are inferred, not surveyed. Canopy height, terrain position, distance from the sea, the mapped woods and parks,
and the color of the aerial photograph decide which of the locally common trees stands at each measured position."""
import math
import numpy as np
from scipy import ndimage as ndi
import shapely
from shapely.geometry import LineString, Point, Polygon


# ---------------------------------------------------------------- water
def water(c, water):
    """Corcoran Lagoon is mapped as marsh; the 2024 photograph shows open water, with an outlet pooled on the beach."""
    from build import osm, polys
    for e in osm(c, 'areas'):
        if e['type'] == 'way' and e['id'] == 37095295: water += [{'g': p.buffer(-4), 'n': 'Corcoran Lagoon', 'k': 'lagoon', 'id': 'w37095295'} for p in polys(c, e)]
    water.append({'g': Polygon([(4132, 1492), (4142, 1493), (4150, 1512), (4166, 1530), (4186, 1548), (4212, 1586), (4228, 1604), (4222, 1622), (4200, 1636), (4196, 1622), (4180, 1602), (4150, 1592), (4122, 1572), (4102, 1546), (4118, 1540), (4132, 1524)]), 'n': None, 'k': 'lagoon', 'id': 'corcoranOutlet', 'level': 1.9})
    for w in water:
        if w['g'].contains(Point(6858, 110)): w['level'] = 1.17; c.creek = w['g']
    return water


def soquel_creek(c, h):
    """Banks that follow the mapped shoreline smoothly between grid points, and solid ground under both ends of the Stockton Avenue bridge."""
    x0, z0, x1, z1 = c.creek.bounds; i0, i1, j0, j1 = int((x0 - c.x0) // 3) - 4, int((x1 - c.x0) // 3) + 6, int((z0 - c.z0) // 3) - 4, int((z1 - c.z0) // 3) + 6; sub = h[j0:j1, i0:i1]
    gx, gz = np.meshgrid(c.x0 + np.arange(i0, i1) * 3., c.z0 + np.arange(j0, j1) * 3.); P = shapely.points(gx, gz); shapely.prepare(c.creek); inside = shapely.contains(c.creek, P); d = shapely.distance(c.creek.boundary, P); d = np.where(inside, -d, d)
    near = np.abs(d) < 9; sub[near] = np.where(d < 0, np.minimum(1.05 + np.maximum(d, -3) * .6, np.where(inside, sub, 9)), np.minimum(sub, 1.2 + 2.2 * np.maximum(d, 0)))[near]
    a, b = np.array([6908.8, 194.8]), np.array([6943.9, 172.7]); L = np.hypot(*(b - a)); u = (b - a) / L; t = (gx - a[0]) * u[0] + (gz - a[1]) * u[1]; o = np.abs((gx - a[0]) * -u[1] + (gz - a[1]) * u[0])
    for lo, hi, y in ((-10, 3.2, 6.7), (L - 3.2, L + 8, 5.4)): m = (o < 9) & (t > lo) & (t < hi); sub[m] = np.maximum(sub[m], y)


# ---------------------------------------------------------------- terrain
STACK = [(-2398, 2738), (-2368, 2738), (-2368, 2784), (-2398, 2784)]     # the detached rock that carries the surviving arch


def terrain(c, h):
    """Take the arch rock out of the height field (a height field cannot have a hole through it); the game adds a model."""
    x0, z0 = STACK[0]; x1, z1 = STACK[2]
    i0, i1, j0, j1 = int((x0 - c.x0) // 3), int((x1 - c.x0) // 3) + 1, int((z0 - c.z0) // 3), int((z1 - c.z0) // 3) + 1
    sub = h[j0:j1, i0:i1]; gx = c.x0 + np.arange(i0, i1) * 3
    sub[:] = np.where(gx[None, :] > -2371, np.minimum(sub, .6), np.minimum(sub, -1.1))
    soquel_creek(c, h)
    return h


# ---------------------------------------------------------------- buildings
DROP = {'w50680102'}                                   # Summer Bandstand: a stage that stands on the beach for part of the year


# Machine-traced footprints the game refers to. Their numbers follow the order of the download, so they are found by place.
TRACED = {'m672': (343, -341.4), 'm1140': (1427.2, 1063.8), 'm1141': (1407.6, 1062.5), 'm1142': (1454.7, 1016.2), 'm1143': (1533.6, 1027.1)}


def buildings_raw(c, raw):
    raw = [b for b in raw if b['i'] not in DROP]; ml = [b for b in raw if b['i'][0] == 'm']
    for b in ml: b['i'] = 'm9' + b['i'][1:].zfill(5)                                   # clear the names below
    for i, (x, z) in TRACED.items():
        b = min(ml, key=lambda b: math.hypot(np.mean(b['g'].exterior.xy[0]) - x, np.mean(b['g'].exterior.xy[1]) - z)); d = b['g'].distance(Point(x, z))
        if d < 3: b['i'] = i
        else: print(f'  traced footprint {i} not found ({d:.0f} m away)')
    return raw


def buildings(c, out):
    """The heights below come from machine estimates that picked up roller coasters, lamp posts or tall trees."""
    low = {'w118718408': 5.5, 'm1140': 5, 'w1528690229': 5.5, 'w54738443': 6}
    for b in out:
        h = b['t'] - b['y']
        if b['i'] in low: b['t'] = round(b['y'] + low[b['i']], 1)
        elif b['k'] in ('shed', 'garage', 'carport') and h > 4.6: b['t'] = round(b['y'] + 3.1, 1)
        elif b['a'] < 45 and h > 6 and not b.get('part'): b['t'] = round(b['y'] + 3.6, 1)
        elif b['k'] in ('house', 'detached', 'yes', 'bungalow') and b['a'] < 260 and h > 10.5 and not b.get('part') and not b.get('T', {}).get('name'): b['t'] = round(b['y'] + 7.6, 1)
        if b['k'] in ('static_caravan', 'trailer', 'stationary_caravan') and h > 4.4: b['t'] = round(b['y'] + 3.7, 1)
    return out


# ---------------------------------------------------------------- trees
# Woods and parks whose dominant trees are known, by OpenStreetMap id: {species: share}. Tall and short trees are separated.
STANDS = {
    'r660498':    dict(tall={'eucalyptus': .92, 'cypress': .08}, low={'willow': .45, 'shrub': .35, 'eucalyptus': .2}),   # monarch grove
    'r660497':    dict(tall={'eucalyptus': .7, 'cypress': .3}, low={'willow': .7, 'shrub': .3}),                        # Moore Creek wetland
    'r660488':    dict(tall={'cypress': .5, 'eucalyptus': .35, 'pine': .15}, low={'shrub': .6, 'willow': .2, 'cypress': .2}),
    'w30735501':  dict(tall={'eucalyptus': 1}, low={'eucalyptus': .7, 'shrub': .3}),                                    # Eucalyptus Grove
    'w116425317': dict(tall={'eucalyptus': .8, 'cypress': .2}, low={'shrub': .5, 'eucalyptus': .3, 'olive': .2}),       # Australian Garden
    'w30735484':  dict(tall={'redwood': 1}, low={'redwood': .8, 'oak': .2}),                                            # Dr. Ball's Redwood Grove
    'w1344740208': dict(tall={'eucalyptus': .55, 'willow': .2, 'cypress': .15, 'redwood': .1}, low={'willow': .6, 'oak': .2, 'shrub': .2}),   # Neary Lagoon
    'w1344740207': dict(tall={'eucalyptus': .5, 'willow': .3, 'cypress': .2}, low={'willow': .7, 'shrub': .3}),
    'w1344740202': dict(tall={'eucalyptus': .5, 'oak': .3, 'willow': .2}, low={'willow': .6, 'oak': .4}),
    'w690574946': dict(tall={'eucalyptus': .6, 'oak': .4}, low={'oak': .6, 'willow': .25, 'shrub': .15}),               # Arana Gulch
    'w42747738':  dict(tall={'eucalyptus': .55, 'oak': .45}, low={'oak': .6, 'willow': .4}),
    'w690574948': dict(tall={'eucalyptus': .6, 'oak': .4}, low={'oak': .6, 'willow': .4}),
    'w678143854': dict(tall={'eucalyptus': .94, 'cypress': .06}, low={'eucalyptus': .5, 'willow': .3, 'shrub': .2}),    # Moran Lake grove
    'w686493774': dict(tall={'eucalyptus': .85, 'cypress': .15}, low={'shrub': .5, 'eucalyptus': .3, 'oak': .2}),       # Escalona Gulch
    'w687450445': dict(tall={'eucalyptus': .5, 'oak': .3, 'willow': .2}, low={'willow': .5, 'oak': .35, 'shrub': .15}), # Rodeo Creek Gulch
    'w42747759':  dict(tall={'eucalyptus': .45, 'oak': .35, 'redwood': .1, 'willow': .1}, low={'oak': .5, 'willow': .35, 'shrub': .15}),
    'w686512124': dict(tall={'eucalyptus': .4, 'redwood': .3, 'oak': .3}, low={'oak': .6, 'willow': .4}),               # Noble Gulch
    'w686512936': dict(tall={'eucalyptus': .4, 'redwood': .3, 'oak': .3}, low={'oak': .6, 'willow': .4}),
    'w479803967': dict(tall={'eucalyptus': .55, 'redwood': .25, 'oak': .2}, low={'oak': .6, 'shrub': .2, 'willow': .2}), # Peery Park, Rispin grounds
    'w458603980': dict(tall={'eucalyptus': .6, 'cypress': .4}, low={'shrub': 1}),
}
FIELD = ['r7058020', 'r660489']                        # Lighthouse Field


def _dec(r): return np.cumsum(np.asarray(r).reshape(-1, 2), 0) / 10
def _poly(a): p = _dec(a['p']); g = Polygon(p) if len(p) > 2 else Polygon(); return g if g.is_valid else g.buffer(0)


def trees(c, T, ft):
    from build import SPECIES, rasterize
    S = {n: i for i, n in enumerate(SPECIES)}; rng = np.random.default_rng(1868)
    H = np.load(c.cache / 'height.npy'); img = np.load(c.cache / 'mosaic.npy', mmap_mode='r'); import pickle
    sea = pickle.load(open(c.cache / 'water.pkl', 'rb'))[1]
    sm = rasterize(c, sea, 3).astype(bool); coast = ndi.distance_transform_edt(~sm) * 3; coast[sm] = 0
    wide = ndi.uniform_filter(H, 61); dip = H - wide                                   # below its surroundings: canyon; above: ridge
    gz, gx = np.gradient(ndi.gaussian_filter(H, 1.5), 3); slope = np.hypot(gx, gz)

    # --- extra plants the canopy model cannot resolve: palms by the beach, bluff scrub, tagged street trees
    ex = []                                                                            # x, z, h, r, species
    for p in ft['points']:
        if p['k'] != 'tree': continue
        x, z = p['x'] / 10, p['z'] / 10
        if 900 < x < 1420 and 1000 < z < 1110: ex.append((x, z, rng.uniform(10, 16), 1.6, S['palmFan']))      # planted along the Boardwalk
    bluff = (coast > 4) & (coast < 34) & (H > 6) & (ndi.maximum_filter(slope, 5) > .25); jj, ii = np.nonzero(bluff)
    keep = rng.random(len(ii)) < .30
    for i, j in zip(ii[keep], jj[keep]):
        x, z = c.x0 + i * 3 + rng.uniform(-1.4, 1.4), c.z0 + j * 3 + rng.uniform(-1.4, 1.4)
        r, g, b = (int(v) for v in img[min(img.shape[0] - 1, int(z - c.z0)), min(img.shape[1] - 1, int(x - c.x0))])
        if g > r - 14 and g > b + 6 and r + g + b < 380: ex.append((x, z, rng.uniform(.6, 1.7), rng.uniform(.7, 1.5), S['shrub']))
    roads = [(LineString(_dec(r['p'])), r) for r in ft['roads'] if len(r['p']) >= 4]
    for g, r in roads:                                                                # Mexican fan palms along the hotel streets by the beach
        n = r.get('n', '')
        if r['c'] in ('footway', 'service', 'cycleway', 'path', 'pedestrian', 'steps') or not (n in ('Beach Street', 'Riverside Avenue', 'Raymond Street', 'Cliff Street', 'Westbrook Street') or n == 'Pacific Avenue' and g.centroid.y > 900): continue
        if g.centroid.x > 1450 or g.centroid.y < 700: continue
        for s in np.arange(6, g.length - 4, 17):
            if rng.random() < .55: continue
            a, b = g.interpolate(s), g.interpolate(min(g.length, s + 1)); dx, dz = b.x - a.x, b.y - a.y; L = math.hypot(dx, dz) or 1; q = (r['w'] / 2 + 1.3) * rng.choice([-1, 1])
            ex.append((a.x - dz / L * q, a.y + dx / L * q, rng.uniform(9, 17), 1.6, S['palmFan']))
    if ex:
        e = np.array(ex); solid = [_poly(b) for b in ft['buildings']]
        bl = rasterize(c, [g.buffer(1.2) for g in solid if not g.is_empty], 2).astype(bool)
        ok = ~bl[((e[:, 1] - c.z0) / 2).round().astype(int), ((e[:, 0] - c.x0) / 2).round().astype(int)]; e = e[ok]
    fixed = np.r_[np.zeros(len(T['x']), bool), np.ones(len(e), bool)]
    T = {'x': np.r_[T['x'], e[:, 0]], 'z': np.r_[T['z'], e[:, 1]], 'h': np.r_[T['h'], e[:, 2]], 'r': np.r_[T['r'], e[:, 3]], 'sp': np.r_[T['sp'], e[:, 4].astype('u1')]}

    # --- habitat of every tree
    x, z, h = T['x'], T['z'], T['h']; n = len(x); i, j = np.clip(((x - c.x0) / 3).round().astype(int), 0, H.shape[1] - 1), np.clip(((z - c.z0) / 3).round().astype(int), 0, H.shape[0] - 1)
    y, dc, tp, sl = H[j, i], coast[j, i], dip[j, i], slope[j, i]
    px = img[np.clip((z - c.z0).astype(int), 0, img.shape[0] - 1), np.clip((x - c.x0).astype(int), 0, img.shape[1] - 1)].astype(float); lum = px.sum(1) / 3; green = px[:, 1] - (px[:, 0] + px[:, 2]) / 2; warm = px[:, 0] - px[:, 2]
    areas = {}
    for a in ft['areas']: areas.setdefault(a['i'], []).append(_poly(a))
    at2 = lambda g: g[np.clip(((z - c.z0) / 2).round().astype(int), 0, g.shape[0] - 1), np.clip(((x - c.x0) / 2).round().astype(int), 0, g.shape[1] - 1)].astype(bool)
    inside = lambda *ids: at2(rasterize(c, [g for q in ids for g in areas.get(q, [])] or [Polygon()], 2))
    wood = at2(rasterize(c, [_poly(a) for a in ft['areas'] if a['k'] in ('wood', 'forest')], 2))
    u, v = rng.random(n), rng.random(n); sp = np.full(n, S['broadleaf'], 'u1')

    def assign(mask, mix):
        """Choose from {species: share} for the trees in mask that are not fixed yet."""
        t = np.cumsum(list(mix.values())); t = t / t[-1]; k = np.array([S[q] for q in mix], 'u1')
        sp[mask] = k[np.searchsorted(t, u[mask], side='right').clip(0, len(k) - 1)]

    # The town: gardens and street trees. The tallest are survivors of the first plantings or volunteer redwoods.
    dark = lum < 78
    assign(h < 5, {'broadleaf': .3, 'shrub': .26, 'olive': .12, 'oak': .12, 'maple': .08, 'jacaranda': .02, 'cypress': .05, 'palmDate': .02, 'birch': .03})
    assign((h >= 5) & (h < 9), {'broadleaf': .3, 'oak': .24, 'maple': .1, 'sycamore': .08, 'olive': .08, 'cypress': .06, 'pine': .05, 'birch': .04, 'palmFan': .03, 'palmDate': .02})
    assign((h >= 9) & (h < 15), {'oak': .28, 'broadleaf': .22, 'sycamore': .1, 'pine': .1, 'cypress': .09, 'eucalyptus': .07, 'redwood': .07, 'palmFan': .05, 'conifer': .02})
    assign((h >= 15) & (h < 22), {'redwood': .3, 'pine': .16, 'eucalyptus': .16, 'cypress': .12, 'oak': .12, 'sycamore': .06, 'palmFan': .08})
    assign(h >= 22, {'redwood': .55, 'eucalyptus': .28, 'pine': .09, 'cypress': .08})
    m = dark & (h > 14) & (u < .6); sp[m] = S['redwood']

    # Within reach of salt wind the cypress and pine take over.
    m = (dc < 420) & (x < 650) & (z > 1350); assign(m & (h >= 6), {'cypress': .62, 'pine': .16, 'eucalyptus': .08, 'palmFan': .05, 'oak': .09}); assign(m & (h < 6), {'shrub': .45, 'cypress': .25, 'broadleaf': .15, 'olive': .15})
    m = inside(*FIELD) | ((x > -120) & (x < 520) & (z > 2150) & (z < 2560)); assign(m & (h >= 6), {'cypress': .74, 'eucalyptus': .12, 'pine': .1, 'palmDate': .04}); assign(m & (h < 6), {'shrub': .6, 'cypress': .4})
    m = (dc < 520) & (x > 1650) & (z > 800); assign(m & (h >= 7), {'cypress': .42, 'palmFan': .16, 'eucalyptus': .16, 'pine': .12, 'broadleaf': .14})

    # Along the San Lorenzo: willow and cottonwood on the banks, planted sycamore on the levee.
    river = LineString([(-60, -1800), (0, -1500), (250, -1230), (420, -900), (560, -470), (660, -80), (720, 250), (760, 480), (1060, 660), (1400, 760), (1580, 900)])
    near = at2(rasterize(c, [river.buffer(75)], 2)); assign(near & (h >= 9), {'sycamore': .34, 'willow': .3, 'eucalyptus': .14, 'redwood': .1, 'broadleaf': .12}); assign(near & (h < 9), {'willow': .6, 'broadleaf': .22, 'shrub': .18})

    # East of the harbor: willow and sycamore along Soquel Creek and around the lagoons, pine and cypress on the Capitola bluffs.
    from build import line, osm
    creek = [LineString(line(c, e['geometry'])) for e in osm(c, 'ways') if e.get('tags', {}).get('name') == 'Soquel Creek']; lagoons = [_poly(w) for w in ft['water'] if w.get('n') in ('Schwan Lagoon', 'Corcoran Lagoon', 'Moran Lake', 'Bonita Lagoon')]
    m = at2(rasterize(c, [g.buffer(42) for g in creek] + [g.buffer(30) for g in lagoons if not g.is_empty] or [Polygon()], 2)) & (x > 2950)
    assign(m & (h >= 9), {'sycamore': .24, 'willow': .22, 'eucalyptus': .2, 'redwood': .16, 'oak': .18}); assign(m & (h < 9), {'willow': .55, 'broadleaf': .2, 'oak': .15, 'shrub': .1}); near = near | m
    m = (dc < 380) & (x > 7450); assign(m & (h >= 7), {'pine': .4, 'cypress': .34, 'eucalyptus': .2, 'oak': .06}); assign(m & (h < 7), {'shrub': .4, 'cypress': .25, 'oak': .2, 'broadleaf': .15})

    # Upland: UCSC, Pogonip, the Pasatiempo and DeLaveaga hills. Redwood fills the canyons and north slopes, Douglas fir and
    # tanoak mix in, live oak and bay hold the drier slopes and the meadow edges.
    up = (z < -900) & ((y > 45) | wood) & ~near; canyon = np.clip(-tp / 9, 0, 1); north = np.clip((c.z0 * 0 - z - 1500) / 1800, 0, 1); tall = np.clip((h - 13) / 13, 0, 1)
    pr = np.clip(.12 + .75 * tall + .35 * canyon + .25 * north * (y > 150) - .25 * np.clip((lum - 75) / 40, 0, 1), 0, .96) * (h > 8)
    red = up & (u < pr); fir = red & (v < np.clip(.16 - .1 * canyon, .04, .2)); rest = up & ~red
    sp[red] = S['redwood']; sp[fir] = S['conifer']; w = v[rest]; sp[rest] = np.where(w < .66, S['oak'], np.where(w < .86, S['broadleaf'], np.where(w < .93, S['pine'], S['shrub'])))
    sp[rest & (h < 4) & (v < .6)] = S['shrub']; sp[up & (h > 24) & (v > .1)] = S['redwood']
    dl = (x > 1500) & (z < -1700); assign(dl & (h >= 10) & (v < .5), {'redwood': .3, 'oak': .35, 'eucalyptus': .2, 'pine': .15})
    # The dry gulches west and east of town
    m = wood & (z > -900) & ~near & (x < -1500); assign(m & (h >= 14), {'eucalyptus': .4, 'redwood': .25, 'oak': .2, 'cypress': .15}); assign(m & (h < 14), {'oak': .62, 'willow': .2, 'shrub': .18})
    for k, s in STANDS.items():
        m = inside(k)
        if m.any(): assign(m & (h >= 9), s['tall']); assign(m & (h < 9), s['low'])

    # Downtown sidewalks: the trees planted when Pacific Avenue was rebuilt after 1989.
    core = (x > 230) & (x < 640) & (z > -420) & (z < 620) & ~near; assign(core & (h < 14), {'sycamore': .3, 'maple': .26, 'broadleaf': .3, 'birch': .06, 'palmFan': .03, 'olive': .05})
    sp[fixed] = T['sp'][fixed]; T['sp'] = sp

    # Crown radius by habit; the measured canopy only gives an average.
    k = {'redwood': .13, 'conifer': .17, 'cypress': .45, 'eucalyptus': .24, 'oak': .48, 'pine': .28, 'palmFan': .1, 'palmDate': .36, 'shrub': .62, 'willow': .46, 'sycamore': .36, 'maple': .37, 'olive': .46, 'jacaranda': .46, 'birch': .22, 'broadleaf': .37}
    T['r'] = np.clip(h * np.array([k[q] for q in SPECIES])[sp] * rng.uniform(.85, 1.2, n), .5, 9); m = sp == S['palmDate']; T['h'][m] = np.clip(h[m], 5, 11); m = sp == S['shrub']; T['h'][m] = np.minimum(T['h'][m], 3.2)
    # Over the cap, thin the deep forest north of campus first: nobody sees into it, and the town keeps every tree.
    cap = c.cfg.get('treeCap', 260000)
    if n > cap:
        cost = (z < -2300) * 2. + (z < -1500) * 1. + (h < 9) * .5 + rng.random(n) - fixed * 9 - (coast[j, i] < 600) * 3; q = np.sort(np.argsort(-cost)[n - cap:]); T = {a: b[q] for a, b in T.items()}
    return T
