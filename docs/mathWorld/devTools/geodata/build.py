"""Turn cached raw data into the compact files the game loads: assets/cities/<id>/*
   python build.py santaCruz [montreal ...] [--only height,image,far,trees,features]

Everything is in the city's local frame (meters, x east, z south, y = meters above sea level).
City-specific corrections live in cities/<id>.py; see README.md for the hooks."""
import gzip, importlib.util, io, json, math, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from shapely import STRtree, make_valid, polygons, points as shp_points
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import polygonize, unary_union, linemerge
from shapely.prepared import prep
from common import City, HERE

Image.MAX_IMAGE_PIXELS = None


# ---------------------------------------------------------------- helpers
def hooks(c):
    p = HERE / 'cities' / f'{c.id}.py'
    if not p.exists(): return None
    spec = importlib.util.spec_from_file_location('hooks_' + c.id, p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def hook(c, name, *a, default=None):
    f = getattr(c.hooks, name, None)
    return f(c, *a) if f else default

def pack(path, raw): path.write_bytes(gzip.compress(raw, 9, mtime=0)); return path.stat().st_size

def osm(c, theme):
    seen, out = set(), []
    for e in json.loads((c.cache / f'osm_{theme}.json').read_text())['elements']:
        k = (e['type'], e['id'])
        if k not in seen: seen.add(k); out.append(e)
    return out

def line(c, geom): return [c.xz(g['lat'], g['lon']) for g in geom if g]

def polys(c, e, clip=True):
    """OSM closed way or multipolygon relation to clipped shapely polygons in the local frame."""
    if e['type'] == 'way':
        pts = line(c, e.get('geometry', []))
        if len(pts) < 4 or pts[0] != pts[-1]: return []
        g = Polygon(pts)
    else:
        rings = {'outer': [], 'inner': []}
        for m in e.get('members', []):
            if m['type'] == 'way' and m.get('geometry'):
                p = line(c, m['geometry'])
                if len(p) > 1: rings['inner' if m.get('role') == 'inner' else 'outer'].append(LineString(p))
        o = unary_union(list(polygonize(unary_union(rings['outer'])))) if rings['outer'] else Polygon()
        i = unary_union(list(polygonize(unary_union(rings['inner'])))) if rings['inner'] else Polygon()
        g = o.difference(i)
    if not g.is_valid: g = make_valid(g)
    if clip: g = g.intersection(c.frame)
    return [p for p in getattr(g, 'geoms', [g]) if isinstance(p, Polygon) and p.area > 1]

def ring(r, scale=10):
    """Delta-coded integer ring in decimeters, closing vertex dropped."""
    a = np.round(np.asarray(r)[:-1 if len(r) > 1 and tuple(r[0]) == tuple(r[-1]) else None] * scale).astype(int)
    d = np.vstack([a[:1], np.diff(a, axis=0)]); keep = np.ones(len(d), bool); keep[1:] = np.abs(d[1:]).sum(1) > 0
    return d[keep].ravel().tolist()

def poly_out(p):
    p = p.simplify(.12); o = {'p': ring(list(p.exterior.coords))}
    h = [ring(list(i.coords)) for i in p.interiors if Polygon(i).area > 2]
    if h: o['h'] = h
    return o

def num(v):
    try: return float(str(v).replace(',', '.').split()[0].rstrip('m'))
    except (ValueError, IndexError): return None

def rasterize(c, geoms, step, values=None, dtype='u1', all_touched=False):
    from rasterio.features import rasterize as R
    from rasterio.transform import from_origin
    shp = ((c.z1 - c.z0) // step + 1, (c.x1 - c.x0) // step + 1)
    geoms = [(g, 1 if values is None else values[i]) for i, g in enumerate(geoms) if not g.is_empty]
    # rasterio is north-up; our z grows southwards, so flip the sign of the pixel height
    from affine import Affine
    t = Affine(step, 0, c.x0 - step / 2, 0, step, c.z0 - step / 2)
    return R(geoms, out_shape=shp, transform=t, dtype=dtype, all_touched=all_touched) if geoms else np.zeros(shp, dtype)

def sample(c, grid, x, z, step):
    """Bilinear sample of a node-registered grid."""
    fx = np.clip((np.asarray(x) - c.x0) / step, 0, grid.shape[1] - 1.001); fz = np.clip((np.asarray(z) - c.z0) / step, 0, grid.shape[0] - 1.001)
    i, j = fx.astype(int), fz.astype(int); u, v = fx - i, fz - j
    return (grid[j, i] * (1 - u) + grid[j, i + 1] * u) * (1 - v) + (grid[j + 1, i] * (1 - u) + grid[j + 1, i + 1] * u) * v


# ---------------------------------------------------------------- water and terrain
def sea_polygons(c):
    """Assemble the coastline: land is on the left of every OSM coastline way."""
    ways = [LineString(line(c, e['geometry'])) for e in osm(c, 'ways') if e.get('tags', {}).get('natural') == 'coastline']
    ways = [w.intersection(c.frame) for w in ways if w.intersects(c.frame)]
    if not ways: return great_lake(c)
    merged = unary_union(ways)
    m = merged if isinstance(merged, LineString) else linemerge(merged)
    out = []
    lines = list(getattr(m, 'geoms', [m]))
    for f in polygonize(unary_union(lines + [c.frame.boundary])):
        vote = 0
        for l in lines:
            if f.distance(l) > .5: continue
            n = max(2, int(l.length // 40))
            for s in np.linspace(.02, .98, n):
                a, b = l.interpolate(s * l.length - .5), l.interpolate(s * l.length + .5); dx, dz = b.x - a.x, b.y - a.y; q = math.hypot(dx, dz) or 1
                # x east, z south: right-hand side of travel (dx, dz) is (-dz, dx)
                r = Point((a.x + b.x) / 2 - dz / q * 1.5, (a.y + b.y) / 2 + dx / q * 1.5); le = Point((a.x + b.x) / 2 + dz / q * 1.5, (a.y + b.y) / 2 - dx / q * 1.5)
                vote += f.contains(r); vote -= f.contains(le)
        if vote > 0: out.append(f)
    return out

def great_lake(c):
    """A lake big enough to play the sea (cfg.lake, by name), with the harbors that open onto it."""
    if not c.cfg.get('lake'): return []
    es = [(e, e.get('tags', {})) for e in osm(c, 'areas')]
    lake = unary_union([p for e, t in es if t.get('natural') == 'water' and t.get('name') == c.cfg['lake'] for p in polys(c, e)])
    if lake.is_empty: return []
    near = lake.buffer(3); arms = [p for e, t in es if t.get('water') in ('harbour', 'lock') for p in polys(c, e) if p.intersects(near)]
    g = unary_union([lake] + [a.buffer(.6) for a in arms])
    return [p for p in getattr(g, 'geoms', [g]) if isinstance(p, Polygon) and p.area > 400]

def build_height(c):
    h = np.load(c.cache / ('regional.npy' if c.cfg.get('demTile') else 'dtm.npy')).astype('f8') - c.cfg.get('datum', 0); step = c.cell
    bad = ~np.isfinite(h)
    if bad.any(): h = h[tuple(ndi.distance_transform_edt(bad, return_distances=False, return_indices=True))]
    sea = sea_polygons(c); water = []
    for e in osm(c, 'areas'):
        t = e.get('tags', {})
        if t.get('natural') in ('water', 'bay') or t.get('landuse') in ('reservoir', 'basin') and t.get('water'):
            if t.get('natural') == 'bay' or t.get('intermittent') == 'yes': continue
            for p in polys(c, e):
                if p.area > 25: water.append({'g': p, 'n': t.get('name'), 'k': t.get('water') or 'water', 'id': f"{e['type'][0]}{e['id']}"})
    water = hook(c, 'water', water, default=water)
    # Drop duplicates nested in larger water bodies (e.g. riverbank pieces mapped twice)
    water.sort(key=lambda w: -w['g'].area); out = []
    for w in water:
        if any(o['g'].contains(w['g'].representative_point()) and o['g'].intersection(w['g']).area > .9 * w['g'].area for o in out): continue
        out.append(w)
    water = out
    sm = rasterize(c, sea, step).astype(bool) if sea else np.zeros(h.shape, bool)
    if sm.any():
        d_in, d_out = ndi.distance_transform_edt(sm) * step, ndi.distance_transform_edt(~sm) * step
        h[sm] = -np.minimum(.25 + .035 * d_in[sm] + .00012 * d_in[sm] ** 2, 45)
        land = ~sm; h[land] = np.maximum(h[land], np.minimum(.15 + .05 * d_out[land], .9))
    for w in water:
        x0, z0, x1, z1 = w['g'].bounds; i0, i1 = max(0, int((x0 - c.x0) // step) - 1), min(c.cols, int((x1 - c.x0) // step) + 3); j0, j1 = max(0, int((z0 - c.z0) // step) - 1), min(c.rows, int((z1 - c.z0) // step) + 3)
        gx, gz = np.meshgrid(c.x0 + np.arange(i0, i1) * step, c.z0 + np.arange(j0, j1) * step)
        from shapely import contains_xy
        m = contains_xy(w['g'], gx, gz); sub = h[j0:j1, i0:i1]
        if sea and any(s.intersection(w['g']).area > .5 * w['g'].area for s in sea): w['y'] = None; continue
        lev = w.get('level')
        if lev is None: lev = float(np.percentile(sub[m], 20)) if m.any() else float(sample(c, h, w['g'].centroid.x, w['g'].centroid.y, step))
        w['y'] = round(lev, 2)
        if m.any():
            d = ndi.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1] * step
            sub[m] = np.minimum(sub[m], lev - np.minimum(.35 + .12 * d[m], 4))
            rim = ndi.binary_dilation(m, iterations=1) & ~m; sub[rim] = np.maximum(sub[rim], lev + .12)
    h2 = hook(c, 'terrain', h, default=None)
    if h2 is not None: h = h2
    np.save(c.cache / 'height.npy', h.astype('f4'))
    q = np.clip(np.round((h + 60) / c.cfg.get('heightScale', .02)), 0, 65535).astype('u2')
    # Paeth-free planar predictor (left + up - upleft), then split byte planes: ~3x smaller than raw gzip
    d = q.astype('i4').copy(); d[:, 1:] -= q[:, :-1]; d[1:] -= q[:-1]; d[1:, 1:] += q[:-1, :-1]; d = (d & 0xffff).astype('u2')
    n = pack(c.out / 'height.bin', (d >> 8).astype('u1').tobytes() + (d & 255).astype('u1').tobytes())
    c.water = [w for w in water if w.get('y') is not None]; c.sea = sea
    import pickle; pickle.dump((c.water, c.sea), open(c.cache / 'water.pkl', 'wb'))
    return f'height {h.shape} {h.min():.1f}..{h.max():.1f} m, {n >> 10} KB, {len(c.water)} water bodies, sea {len(sea)}'


# ---------------------------------------------------------------- imagery
def draw_water(c, im, color=(46, 78, 90)):
    """Rivers and lakes over the overview map, for cities whose ground cover data stops at the shore."""
    from PIL import ImageDraw
    import pickle
    if c.id != 'montreal': return im
    d = ImageDraw.Draw(im); k = im.width / (c.x1 - c.x0); q = lambda r: [((x - c.x0) * k, (z - c.z0) * k) for x, z in r.coords]
    for w in pickle.load(open(c.cache / 'water.pkl', 'rb'))[0]:
        g = w['g']; land = im.copy() if g.interiors else None; d.polygon(q(g.exterior), fill=color)
        for h in g.interiors:                                # islands keep their ground cover
            m = Image.new('L', im.size); ImageDraw.Draw(m).polygon(q(h), fill=255); im.paste(land, mask=m)
    return im


def mosaic(c):
    p = c.cache / 'mosaic.npy'
    if p.exists(): return np.load(p, mmap_mode='r')
    a = np.load(c.cache / 'ortho.npy'); gap = a.max(2) == 0
    if gap.any():                                        # open sea, or outside the published boroughs: wide-area imagery
        f = Image.open(c.out / 'far.webp').convert('RGB'); R = c.cfg['far']; n = f.width
        b = f.crop(tuple(int((v + R) / (2 * R) * n) for v in (c.x0, c.z0, c.x1, c.z1))).resize((a.shape[1], a.shape[0]), Image.BICUBIC); a[gap] = np.asarray(b)[gap]
    np.save(p, a); return a

def _tile(a):
    arr, path, q = a; Image.fromarray(arr).save(path, 'WEBP', quality=q, method=4); return path.stat().st_size

def build_image(c):
    a = np.array(mosaic(c)); b = hook(c, 'imagery', a, default=None)
    if b is not None: a = b
    d = c.out / 'ground'; d.mkdir(exist_ok=True)
    px = c.cfg.get('tilePixels', 1024)
    js = [(a[j*px:(j+1)*px, i*px:(i+1)*px], d / f'{i}_{j}.webp', c.cfg.get('quality', 62)) for i in range(c.nx) for j in range(c.nz)]
    with ProcessPoolExecutor(8) as ex: n = sum(ex.map(_tile, js))
    im = Image.fromarray(a); k = (3072 if max(im.size) > 9000 else 2048) / max(im.size); draw_water(c, im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)).save(c.out / 'overview.webp', quality=72, method=5)
    return f'imagery {len(js)} tiles {n >> 20} MB'

def build_far(c):
    R, d = c.cfg['far'], c.cache / 'far'; N = 512
    def grid(kind, n):
        m = json.loads((d / f'{kind}.json').read_text()); z = m['z']; W, H = (m['x1'] - m['x0'] + 1) * 256, (m['y1'] - m['y0'] + 1) * 256; big = Image.new('RGB', (W, H))
        for x in range(m['x0'], m['x1'] + 1):
            for y in range(m['y0'], m['y1'] + 1):
                p = d / f'{kind}_{z}_{x}_{y}.img'
                if p.exists():
                    try: big.paste(Image.open(p).convert('RGB'), ((x - m['x0']) * 256, (y - m['y0']) * 256))
                    except Exception: pass
        v = -R + 2 * R * (np.arange(n) + (0 if kind == 'h' else .5)) / (n - 1 if kind == 'h' else n); lat = c.lat0 - v / c.mlat; lon = c.lon0 + v / c.mlon; k = 2 ** z
        px = ((lon + 180) / 360 * k - m['x0']) * 256; py = ((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * k - m['y0']) * 256
        return np.asarray(big), px, py
    a, px, py = grid('h', N); e = a[..., 0].astype('f8') * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    yy, xx = np.meshgrid(py - .5, px - .5, indexing='ij'); h = ndi.map_coordinates(ndi.gaussian_filter(e, .7), [yy, xx], order=1, mode='nearest')
    h = hook(c, 'far_height', h, default=h)
    h = np.clip(h - c.cfg.get('datum', 0), -60, 1200 + 60); q = np.round((h + 60) / .05).clip(0, 65535).astype('u2'); dd = q.astype('i4').copy(); dd[:, 1:] -= q[:, :-1]; dd[1:] -= q[:-1]; dd[1:, 1:] += q[:-1, :-1]; dd = (dd & 0xffff).astype('u2')
    n = pack(c.out / 'far.bin', (dd >> 8).astype('u1').tobytes() + (dd & 255).astype('u1').tobytes())
    a, px, py = grid('i', 2048); yy, xx = np.meshgrid(py - .5, px - .5, indexing='ij'); s = max(1, (px[1] - px[0])) / 2.5
    img = np.stack([ndi.map_coordinates(ndi.gaussian_filter(a[..., k].astype('f4'), s if s > .5 else 0), [yy, xx], order=1, mode='nearest') for k in range(3)], 2).clip(0, 255).astype('u1')
    img = hook(c, 'far_image', img, default=img)
    Image.fromarray(img).save(c.out / 'far.webp', quality=66, method=5)
    return f'far {h.min():.0f}..{h.max():.0f} m, {n >> 10} KB + {(c.out / "far.webp").stat().st_size >> 10} KB'


# ---------------------------------------------------------------- buildings
def rects(p):
    """Cover a roughly rectilinear footprint with up to 5 overlapping rectangles (for cross-gabled and hipped roofs).
       Returns [cx, cz, length, width, angle] with the ridge along the long side, or None if it does not fit."""
    q = p.simplify(.35); xy = np.asarray(q.exterior.coords)
    if len(xy) > 26: return None
    e = np.diff(xy, axis=0); L = np.hypot(*e.T); a4 = np.arctan2(e[:, 1], e[:, 0]) * 4; th = math.atan2((L * np.sin(a4)).sum(), (L * np.cos(a4)).sum()) / 4
    ca, sa = math.cos(th), math.sin(th); r = np.c_[xy[:, 0] * ca + xy[:, 1] * sa, -xy[:, 0] * sa + xy[:, 1] * ca]; loc = Polygon(r)
    if not loc.is_valid: return None
    def ticks(v):
        v = np.sort(v); g = [[v[0]]]
        for t in v[1:]: (g[-1].append(t) if t - g[-1][0] < .9 else g.append([t]))
        return np.array([np.mean(k) for k in g])
    X, Y = ticks(r[:, 0]), ticks(r[:, 1])
    if len(X) < 2 or len(Y) < 2 or len(X) > 12 or len(Y) > 12: return None
    pr = prep(loc); ins = np.array([[pr.contains(Point((X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2)) for i in range(len(X) - 1)] for j in range(len(Y) - 1)])
    if not ins.any(): return None
    cw, ch = np.diff(X), np.diff(Y); area = np.outer(ch, cw); U = unary_union([box(X[i], Y[j], X[i + 1], Y[j + 1]) for j in range(ins.shape[0]) for i in range(ins.shape[1]) if ins[j, i]])
    if U.intersection(loc).area / U.union(loc).area < .86: return None
    todo = ins.copy(); out = []; total = area[ins].sum()
    while todo.any() and len(out) < 5:
        best = None
        for j0 in range(ins.shape[0]):
            for i0 in range(ins.shape[1]):
                imax = ins.shape[1]
                for j1 in range(j0, ins.shape[0]):
                    k = i0
                    while k < imax and ins[j1, k]: k += 1
                    imax = k
                    if imax == i0: break
                    new = (area[j0:j1 + 1, i0:imax] * todo[j0:j1 + 1, i0:imax]).sum(); w, h = X[imax] - X[i0], Y[j1 + 1] - Y[j0]
                    if min(w, h) < 1.6: continue
                    s = new + .15 * w * h
                    if new > 0 and (best is None or s > best[0]): best = (s, i0, j0, imax, j1 + 1, new)
        if best is None or best[5] < .035 * total: break
        _, i0, j0, i1, j1, _ = best; todo[j0:j1, i0:i1] = False; w, h = X[i1] - X[i0], Y[j1] - Y[j0]; mx, my = (X[i0] + X[i1]) / 2, (Y[j0] + Y[j1]) / 2
        a = th if w >= h else th + math.pi / 2
        out.append([round((mx * ca - my * sa) * 10), round((mx * sa + my * ca) * 10), round(max(w, h) * 10), round(min(w, h) * 10), round(a % math.pi, 3)])
    return out or None

KEEP = ('name', 'building', 'building:use', 'building:material', 'building:colour', 'roof:shape', 'roof:colour', 'roof:material', 'roof:height', 'roof:levels', 'roof:orientation',
        'amenity', 'shop', 'tourism', 'historic', 'leisure', 'office', 'start_date', 'architect', 'wikipedia', 'wikidata', 'religion', 'addr:housenumber', 'addr:street', 'operator', 'height', 'min_height', 'building:levels', 'building:min_level', 'location', 'layer')
DEFAULT_H = {'garage': 3, 'garages': 3, 'shed': 2.6, 'carport': 2.7, 'roof': 3.6, 'kiosk': 3, 'house': 5.4, 'detached': 5.4, 'bungalow': 4.2, 'apartments': 9, 'retail': 6, 'commercial': 7.5, 'office': 10.5, 'church': 11, 'school': 5.5, 'university': 11, 'dormitory': 12, 'hotel': 11, 'industrial': 7, 'warehouse': 7, 'greenhouse': 3.5}

def build_features(c):
    import pickle
    if not hasattr(c, 'water'): c.water, c.sea = pickle.load(open(c.cache / 'water.pkl', 'rb'))
    H = np.load(c.cache / 'height.npy'); img = mosaic(c); resolution = c.cfg.get("tilePixels", 1024) / 1024
    ov = json.loads((c.cache / 'overture.json').read_text()); ovh = {}
    for o in ov:
        if o['id'] and o['src'] == 'OpenStreetMap': ovh[o['id'].split('@')[0]] = o
    lidar = None
    if (c.cache / 'dsm.npy').exists(): lidar = np.nan_to_num(np.load(c.cache / 'dsm.npy') - np.load(c.cache / 'dtm2.npy'))
    raw, parts = [], []
    for e in osm(c, 'buildings'):
        t = e.get('tags', {}); i = f"{e['type'][0]}{e['id']}"
        if t.get('building') == 'no' or t.get('location') == 'underground' or (num(t.get('layer')) or 0) < 0: continue
        for k, p in enumerate(polys(c, e, clip=False)):
            if p.area < 5 or not c.frame.contains(p.representative_point()): continue
            (parts if 'building:part' in t else raw).append({'i': i + (f'.{k}' if k else ''), 'g': p, 't': t})
    tree = STRtree([b['g'] for b in raw])
    n_ml = 0
    for o in ov:                                         # footprints that OSM lacks
        if o['g'] is None: continue
        for g in getattr(shape(o['g']), 'geoms', [shape(o['g'])]):
            p = Polygon([c.xz(y, x) for x, y, *_ in g.exterior.coords])
            if not p.is_valid or p.area < 12 or not c.frame.contains(p.centroid): continue
            if any(raw[j]['g'].intersection(p).area > .15 * p.area for j in tree.query(p)): continue
            raw.append({'i': f'm{n_ml}', 'g': p, 't': {'building': 'yes'}, 'ov': o}); n_ml += 1
    ptree = STRtree([p['g'] for p in parts]) if parts else None
    raw = hook(c, 'buildings_raw', raw, default=raw)
    out, src = [], {}
    for b in raw + [dict(p, part=True) for p in parts]:
        p, t = b['g'], b['t']; o = b.get('ov') or ovh.get(b['i'].split('.')[0]) or {}; kind = t.get('building') or 'part'
        lev = num(t.get('building:levels')) or o.get('f'); h = num(t.get('height')); s = 'osm'
        if lidar is not None and not (h and b.get('part')):
            x0, z0, x1, z1 = p.bounds; gx, gz = np.meshgrid(np.arange(x0 + 1, x1, 2), np.arange(z0 + 1, z1, 2))
            from shapely import contains_xy
            q = p.buffer(-.8); m = contains_xy(q if not q.is_empty else p, gx, gz)
            if m.sum() >= 3:
                v = sample(c, lidar, gx[m], gz[m], 2); v = v[v > 1.5]
                if len(v) >= 3: hh = float(np.percentile(v, 70)); h, s = (hh, 'lidar') if not b.get('part') or not h else (h, s)
        if not h and lev and t.get('building:levels'): h, s = lev * 3.3 + .8, 'levels'
        if not h and o.get('h'): h, s = o['h'], 'overture'
        if not h: h, s = DEFAULT_H.get(kind) or (4.6 if p.area < 260 else 6), 'default'
        src[s] = src.get(s, 0) + 1
        xs, zs = np.asarray(p.exterior.coords).T; g = sample(c, H, xs, zs, c.cell); y0 = float(g.min()); y1 = float(np.median(g))
        r = {'i': b['i'], **poly_out(p), 'y': round(y0, 1), 't': round(y1 + max(2.2, h), 1), 'k': kind, 'a': round(p.area)}
        mh = num(t.get('min_height')) or ((num(t.get('building:min_level')) or 0) * 3.3)
        if mh: r['m'] = round(y1 + mh, 1)
        if lev: r['l'] = int(max(1, lev))
        if b.get('part'): r['part'] = 1
        elif ptree is not None:
            cov = sum(parts[j]['g'].intersection(p).area for j in ptree.query(p)) / p.area
            if cov > .55: r['hasParts'] = 1             # parts replace the outline
        if p.area < 1600 and not p.interiors:
            R = rects(p)
            if R: r['R'] = R
        q = p.buffer(-1.2); q = p if q.is_empty else q; xm, zm = q.representative_point().coords[0]; pts = [(xm, zm)] + [(xm + (x - xm) * .5, zm + (z - zm) * .5) for x, z in list(q.exterior.coords if isinstance(q, Polygon) else q.geoms[0].exterior.coords)[:12]]
        px = np.array([img[min(img.shape[0] - 1, max(0, int((z - c.z0)*resolution))), min(img.shape[1] - 1, max(0, int((x - c.x0)*resolution)))] for x, z in pts]); r['rc'] = '%02x%02x%02x' % tuple(int(v) for v in np.median(px, 0))
        tg = {k: t[k] for k in KEEP if k in t and k not in ('height', 'min_height', 'building:levels', 'building:min_level')}
        if tg.get('building') in ('yes', kind): tg.pop('building', None)
        if tg: r['T'] = tg
        out.append(r)
    out = hook(c, 'buildings', out, default=out)

    # ---- roads, rails, barriers
    W = {'motorway': 11, 'trunk': 11, 'primary': 12.5, 'secondary': 11, 'tertiary': 10, 'residential': 8.8, 'unclassified': 8, 'living_street': 6.5, 'motorway_link': 6, 'trunk_link': 6, 'primary_link': 6, 'secondary_link': 6, 'tertiary_link': 6,
         'service': 4.6, 'pedestrian': 6, 'footway': 2, 'cycleway': 2.6, 'path': 1.5, 'steps': 2.2, 'track': 3, 'busway': 7, 'corridor': 0, 'raceway': 6, 'bridleway': 2}
    roads, lines = [], []
    for e in osm(c, 'ways'):
        t = e.get('tags', {}); g = LineString(line(c, e['geometry'])) if len(e.get('geometry', [])) > 1 else None
        if g is None or not g.intersects(c.frame): continue
        if 'highway' in t:
            k = t['highway']
            if t.get('area') == 'yes' or W.get(k, 0) == 0 or t.get('indoor') == 'yes': continue
            lanes = num(t.get('lanes')); w = num(t.get('width'))
            if not w or w > 45: w = W[k] if not lanes or k in ('footway', 'path', 'service') else lanes * (3.6 if k in ('motorway', 'trunk') else 3.2) + (3.2 if k in ('residential', 'tertiary', 'secondary', 'unclassified') and t.get('parking:both') != 'no' and lanes <= 3 else .8)
            if k == 'service' and t.get('service') in ('driveway', 'parking_aisle'): w = 3 if t['service'] == 'driveway' else 5.5
            r = {'i': e['id'], 'c': k, 'w': round(w, 1)}
            for a, b in (('name', 'n'), ('surface', 's'), ('sidewalk', 'sw'), ('service', 'sv'), ('footway', 'f'), ('crossing:markings', 'x'), ('crossing', 'cr'), ('cycleway', 'cy'), ('cycleway:right', 'cy'), ('maxspeed', 'v'), ('lit', 'lit')):
                if t.get(a) and b not in r: r[b] = t[a]
            if lanes: r['l'] = int(lanes)
            if t.get('oneway') == 'yes' or k == 'motorway' or t.get('junction') == 'roundabout': r['o'] = 1
            if t.get('bridge') not in (None, 'no'): r['b'] = 1
            if t.get('tunnel') not in (None, 'no') or t.get('covered') == 'yes': r['u'] = 1
            if num(t.get('layer')): r['y'] = int(num(t['layer']))
            for q in getattr(g.intersection(c.frame.buffer(-1)), 'geoms', [g.intersection(c.frame.buffer(-1))]):
                if isinstance(q, LineString) and q.length > .8: roads.append({**r, 'p': ring(list(q.simplify(.08).coords))})
        else:
            k = t.get('railway') or t.get('barrier') or t.get('natural') or t.get('waterway') or t.get('aerialway')
            if k in ('coastline', 'abandoned', 'razed', 'proposed', 'disused', 'construction', 'kerb', 'riverbank', 'platform_edge') or not k: continue
            r = {'k': k, 'i': e['id']}
            for a, b in (('name', 'n'), ('height', 'h'), ('fence_type', 'ft'), ('material', 'mt'), ('service', 'sv')):
                if t.get(a): r[b] = t[a]
            if t.get('bridge') not in (None, 'no'): r['b'] = 1
            if t.get('tunnel') not in (None, 'no'): r['u'] = 1
            for q in getattr(g.intersection(c.frame.buffer(-1)), 'geoms', [g.intersection(c.frame.buffer(-1))]):
                if isinstance(q, LineString) and q.length > .8: lines.append({**r, 'p': ring(list(q.simplify(.1).coords))})

    # ---- areas
    areas = []
    for e in osm(c, 'areas'):
        t = e.get('tags', {}); k = (t.get('area:highway') and 'plaza') or (t.get('highway') == 'pedestrian' and 'plaza') or (t.get('place') == 'square' and 'square') or t.get('man_made') or t.get('natural') or t.get('leisure') or (t.get('amenity') and t['amenity']) or t.get('landuse') or t.get('tourism') or t.get('attraction') or (t.get('roller_coaster') and 'roller_coaster')
        if not k or k in ('water', 'bay', 'coastline', 'nature_reserve') or 'building' in t: continue
        for p in polys(c, e):
            r = {'k': k, 'i': f"{e['type'][0]}{e['id']}", **poly_out(p), 'a': round(p.area)}
            for a, b in (('name', 'n'), ('surface', 's'), ('sport', 'sp'), ('landuse', 'lu'), ('leaf_type', 'lt'), ('layer', 'y'), ('parking', 'pk')):
                if t.get(a) and t[a] != k: r[b] = t[a]
            areas.append(r)
    areas.sort(key=lambda r: -r['a']); areas = hook(c, 'areas', areas, default=areas)
    wat = [{'k': w['k'], 'i': w['id'], 'y': w['y'], **({'n': w['n']} if w.get('n') else {}), **poly_out(w['g'])} for w in c.water]

    # ---- points
    pts = []
    for e in osm(c, 'points'):
        t = e.get('tags', {}); x, z = c.xz(e['lat'], e['lon'])
        if not (c.x0 < x < c.x1 and c.z0 < z < c.z1): continue
        r = {'x': round(x * 10), 'z': round(z * 10)}; nat, hw = t.get('natural'), t.get('highway')
        if nat == 'tree': r['k'] = 'tree'; r.update({b: t[a] for a, b in (('genus', 'g'), ('species', 'g'), ('height', 'h'), ('leaf_type', 'lt')) if t.get(a)})
        elif hw: r['k'] = hw; r.update({'x_': t[a] for a in ('crossing:markings', 'crossing') if t.get(a)})
        elif t.get('emergency') == 'fire_hydrant': r['k'] = 'hydrant'
        else:
            for a in ('shop', 'amenity', 'tourism', 'historic', 'leisure', 'office', 'craft', 'railway', 'man_made', 'natural'):
                if t.get(a): r['k'], r['v'] = a, t[a]; break
            else: continue
            if t.get('name'): r['n'] = t['name']
            for a, b in (('cuisine', 'cu'), ('description', 'd'), ('artist_name', 'ar'), ('artwork_type', 'at'), ('backrest', 'br'), ('direction', 'dir'), ('addr:housenumber', 'hn')):
                if t.get(a): r[b] = t[a]
        pts.append(r)
    pts = hook(c, 'points', pts, default=pts); roads = hook(c, 'roads', roads, default=roads)
    doc = {'buildings': out, 'roads': roads, 'lines': lines, 'areas': areas, 'water': wat, 'points': pts, 'sea': bool(c.sea)}
    n = pack(c.out / 'features.json', json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode())
    return f"features {n >> 10} KB: {len(out)} buildings ({n_ml} ML, {len(parts)} parts; heights {src}; {sum('R' in b for b in out)} with roof rects), {len(roads)} roads, {len(areas)} areas, {len(pts)} points"


# ---------------------------------------------------------------- trees
SPECIES = ['broadleaf', 'oak', 'maple', 'redwood', 'conifer', 'cypress', 'eucalyptus', 'palmFan', 'palmDate', 'pine', 'birch', 'shrub', 'willow', 'sycamore', 'jacaranda', 'olive']

def build_trees(c):
    """One tree per canopy-height local maximum; window size grows with height. Buildings, water and road beds are excluded."""
    if (c.cache / 'dsm.npy').exists(): chm = np.nan_to_num(np.load(c.cache / 'dsm.npy') - np.load(c.cache / 'dtm2.npy')).clip(0, 60)
    else: chm = np.load(c.cache / 'chm.npy').astype('f4')
    ft = json.loads(gzip.decompress((c.out / 'features.json').read_bytes()))
    def dec(r): return np.cumsum(np.asarray(r).reshape(-1, 2), 0) / 10
    bl = rasterize(c, [Polygon(dec(b['p'])) for b in ft['buildings'] if len(b['p']) >= 6], 2, all_touched=True).astype(bool)
    rd = rasterize(c, [LineString(dec(r['p'])).buffer(max(.8, r['w'] / 2 - 1)) for r in ft['roads'] if len(r['p']) >= 4 and r['c'] not in ('footway', 'path', 'steps', 'track', 'service') and not r.get('u')], 2).astype(bool)
    wt = rasterize(c, [Polygon(dec(w['p'])) for w in ft['water']] + [g for g in c_sea(c)], 2).astype(bool)
    s = ndi.gaussian_filter(np.where(bl, 0, chm), .7); lo = c.cfg.get('treeMin', 3)
    peaks = np.zeros(s.shape, bool)
    for a, b, r in ((lo, 7, 1), (7, 14, 2), (14, 24, 2), (24, 90, 3)):
        yy, xx = np.ogrid[-r:r + 1, -r:r + 1]; m = ndi.maximum_filter(s, footprint=xx * xx + yy * yy <= r * r + 1); peaks |= (s == m) & (s >= a) & (s < b)
    peaks &= ~(bl | rd | wt); j, i = np.nonzero(peaks); rng = np.random.default_rng(7)
    x, z, h = c.x0 + i * 2 + rng.uniform(-.8, .8, len(i)), c.z0 + j * 2 + rng.uniform(-.8, .8, len(i)), np.maximum(chm[j, i], s[j, i])
    # Closed canopy is smooth in the 1-2 m height model, so treetops alone undercount it. Fill what is left at a
    # spacing that grows with height, taking each tree's height from the canopy at that spot.
    free = (s >= max(4, lo)) & ~(bl | rd | wt); fj, fi = np.nonzero(free); order = rng.permutation(len(fi)); taken = {}; G = 8
    # Thin the candidate pool before gap filling in large, densely forested maps.
    if c.cfg.get('fillTrials') and len(order) > c.cfg['fillTrials']:
        sample_ids = order[:c.cfg['fillTrials']]
        fi, fj = fi[sample_ids], fj[sample_ids]
        order = range(len(fi))
    def close(px, pz, d):
        a, b = int(px // G), int(pz // G)
        return any((px - qx) ** 2 + (pz - qz) ** 2 < d * d for da in (-1, 0, 1) for db in (-1, 0, 1) for qx, qz in taken.get((a + da, b + db), ()))
    for px, pz in zip(x, z): taken.setdefault((int(px // G), int(pz // G)), []).append((px, pz))
    ax, az, ah = [], [], []; jit = rng.uniform(-1, 1, (len(fi), 2)); dens = c.cfg.get('fillSpacing', 1.0)
    for q in order:
        H1 = float(s[fj[q], fi[q]]); px, pz = c.x0 + fi[q] * 2 + jit[q, 0], c.z0 + fj[q] * 2 + jit[q, 1]
        if close(px, pz, min(7.9, (2.6 + .16 * H1) * dens)): continue
        taken.setdefault((int(px // G), int(pz // G)), []).append((px, pz)); ax.append(px); az.append(pz); ah.append(H1 * (.82 + .2 * abs(jit[q, 0])))
    x, z, h = np.r_[x, ax], np.r_[z, az], np.r_[h, ah]
    T = dict(x=x, z=z, h=h, sp=np.zeros(len(x), 'u1'), r=np.clip(.9 + .17 * h, 1.2, 7)); T = hook(c, 'trees', T, ft, default=T)
    cap = c.cfg.get('treeCap', 260000); k = len(T['x'])
    if k > cap: q = np.sort(rng.permutation(k)[:cap]); T = {a: b[q] for a, b in T.items()}
    k = len(T['x']); rec = np.zeros(k, dtype=[('x', '<u2'), ('z', '<u2'), ('h', 'u1'), ('sp', 'u1'), ('r', 'u1'), ('s', 'u1')])
    ts = tree_scale(c); rec['x'], rec['z'] = np.clip((T['x'] - c.x0) * ts, 0, 65535), np.clip((T['z'] - c.z0) * ts, 0, 65535)
    rec['h'], rec['sp'], rec['r'], rec['s'] = np.clip(T['h'] * 4, 4, 255), T['sp'], np.clip(T['r'] * 20, 10, 255), rng.integers(0, 256, k)
    q = np.lexsort((rec['x'], rec['z'] // 512, )); rec = rec[q]
    n = pack(c.out / 'trees.bin', b''.join(rec[f].tobytes() if rec[f].dtype.itemsize == 1 else rec[f].view('u1').reshape(-1, 2).T.tobytes() if rec[f].flags.c_contiguous else np.ascontiguousarray(rec[f]).view('u1').reshape(-1, 2).T.tobytes() for f in ('x', 'z', 'h', 'sp', 'r', 's')))
    c.ntrees = k
    return f'trees {k} ({n >> 10} KB), median {np.median(T["h"]):.1f} m, species {dict(zip(*[a.tolist() for a in np.unique(rec["sp"], return_counts=True)]))}'

def tree_scale(c):
    """Steps per meter of the 16-bit tree positions: 8, or 4 for areas wider than 8 km."""
    return 8 if max(c.x1 - c.x0, c.z1 - c.z0) * 8 < 65536 else 4

def c_sea(c):
    import pickle; return pickle.load(open(c.cache / 'water.pkl', 'rb'))[1]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; only = next((a.split('=')[1] if '=' in a else None for a in sys.argv if a.startswith('--only')), None)
    if '--only' in sys.argv: only = sys.argv[sys.argv.index('--only') + 1]; args = [a for a in args if a != only]
    steps = {'far': build_far, 'height': build_height, 'image': build_image, 'features': build_features, 'trees': build_trees}
    for cid in args:
        c = City(cid); c.frame = box(c.x0, c.z0, c.x1, c.z1); c.hooks = hooks(c)
        for k, f in steps.items():
            if only and k not in only.split(','): continue
            t = time.time(); print(f'{cid:13s} {f(c)}  [{time.time() - t:.0f}s]', flush=True)
        mp = c.out / 'meta.json'; old = json.loads(mp.read_text()) if mp.exists() else {}
        meta = dict(id=cid, name=c.cfg['name'], origin=dict(lat=c.lat0, lon=c.lon0), mPerLat=round(c.mlat, 4), mPerLon=round(c.mlon, 4), bounds=dict(x0=c.x0, x1=c.x1, z0=c.z0, z1=c.z1),
                    height=dict(cols=c.cols, rows=c.rows, cell=c.cell, scale=c.cfg.get('heightScale', .02), offset=-60), ground=dict(nx=c.nx, nz=c.nz, size=1024), far=dict(radius=c.cfg['far'], n=512, scale=.05, offset=-60),
                    trees=getattr(c, 'ntrees', old.get('trees', 0)), treeScale=tree_scale(c), species=SPECIES, built=time.strftime('%Y-%m-%d'),
                    credits=['© OpenStreetMap contributors (ODbL)', 'Overture Maps Foundation'] + (['USGS 3DEP and USGS imagery' if c.cfg.get('imagery') == 'usgs' else 'USGS 3DEP and NAIP (public domain)', 'Canopy height: Meta / World Resources Institute (CC BY 4.0)'] if c.cfg['sources'] == 'us'
                             else ['Surface classification: Ville de Montréal (CC BY 4.0)', 'Lidar: Natural Resources Canada (OGL-Canada)', 'Sentinel-2 cloudless by EOX (CC BY 4.0)']))
        mp.write_text(json.dumps(meta, indent=1, ensure_ascii=False))


if __name__ == '__main__': main()
