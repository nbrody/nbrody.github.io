"""Download raw source data for one or more cities into the cache (all sources in parallel).
   python fetch.py santaCruz montreal ...      GEODATA_CACHE overrides ~/.cache/mathworld-geodata"""
import json, math, sys, threading, time, zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
import numpy as np
from common import City, get, CACHE

OVERPASS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter']
OVERTURE = '2026-12-16.0'

OSM = {
    'buildings': 'way["building"]({b});relation["building"]({b});way["building:part"]({b});relation["building:part"]({b});',
    'ways': 'way["highway"]({b});way["railway"]({b});way["waterway"]({b});way["barrier"]({b});way["natural"~"^(cliff|tree_row|coastline)$"]({b});way["aerialway"]({b});',
    'areas': ''.join(f'way{q}({{b}});relation{q}({{b}});' for q in (
        '["natural"~"^(water|wood|beach|sand|scrub|grassland|bare_rock|rock|wetland|heath|bay)$"]', '["landuse"]', '["leisure"]',
        '["amenity"~"^(parking|fountain|school|university|college|hospital|marketplace)$"]', '["man_made"~"^(pier|bridge|breakwater|groyne|tower|chimney)$"]',
        '["place"="square"]', '["area:highway"]', '["highway"="pedestrian"]["area"="yes"]', '["tourism"~"^(zoo|theme_park|attraction|museum)$"]', '["attraction"]', '["roller_coaster"]')),
    'points': ''.join(f'node{q}({{b}});' for q in (
        '["natural"~"^(tree|peak|rock|stone)$"]', '["highway"~"^(crossing|traffic_signals|street_lamp|stop|bus_stop)$"]', '["amenity"]', '["shop"]', '["tourism"]',
        '["historic"]', '["man_made"]', '["leisure"]', '["railway"~"^(station|subway_entrance|tram_stop)$"]', '["emergency"="fire_hydrant"]', '["office"]', '["craft"]')),
}


OSM_TURN = threading.Lock()          # public mirrors throttle parallel queries


def osm(c, theme):
    w, s, e, n = c.box; b = f'{s:.6f},{w:.6f},{n:.6f},{e:.6f}'
    q = f'[out:json][timeout:80];({OSM[theme].format(b=b)});out geom qt;'
    with OSM_TURN: p = get(OVERPASS, c.cache / f'osm_{theme}.json', data={'data': q}, check=lambda r: r.text.lstrip().startswith('{') and '"remark": "runtime error' not in r.text[-600:], tries=8)
    return f'osm {theme}: {p.stat().st_size >> 10} KB'


def overture(c):
    """Building heights and footprints OSM lacks (Microsoft/Google ML), joined later on the OSM id."""
    out = c.cache / 'overture.json'
    if out.exists(): return 'overture: cached'
    import duckdb
    w, s, e, n = c.box; d = duckdb.connect()
    d.execute("install httpfs;load httpfs;install spatial;load spatial;set s3_region='us-west-2';set threads=6")
    rows = d.execute(f"""select sources[1].record_id, sources[1].dataset, height, num_floors, roof_shape, class, ST_AsGeoJSON(geometry)
        from read_parquet('s3://overturemaps-us-west-2/release/{OVERTURE}/theme=buildings/type=building/*')
        where bbox.xmin<{e} and bbox.xmax>{w} and bbox.ymin<{n} and bbox.ymax>{s}""").fetchall()
    out.write_text(json.dumps([dict(id=r[0], src=r[1], h=r[2], f=r[3], roof=r[4], cls=r[5], g=None if r[1] == 'OpenStreetMap' else json.loads(r[6])) for r in rows]))
    return f'overture: {len(rows)} buildings'


DEM_LOCK = threading.Lock()

def dem_us(c):
    """USGS 3DEP bare-earth lidar, sampled exactly on the city grid."""
    if c.cfg.get('demTile'):
        tile = c.cfg['demTile']
        name = f'USGS_13_{tile}.tif'
        url = f'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{tile}/{name}'
        with DEM_LOCK:
            path = get(url, CACHE / name)
        return warp(str(path), c.cache / 'regional.npy', c, c.cell)
    out = c.cache / 'dtm.npy'
    if out.exists(): return 'dtm: cached'
    import rasterio
    from rasterio.merge import merge
    # ArcGIS grows the box until pixels are square in degrees, so ask for sizes that already are, then resample.
    # Vertical strips, a few pixels of overlap, fetched side by side: one wide request often times out.
    k = max(1, round((c.x1 - c.x0) / 3500)); W = (c.x1 - c.x0 + c.cell) / k
    def strip(i):
        xa, xb = c.x0 - c.cell / 2 + i * W - 12 * (i > 0), c.x0 - c.cell / 2 + (i + 1) * W + 12 * (i < k - 1); n, w = c.ll(xa, c.z0 - c.cell / 2); s, e = c.ll(xb, c.z1 + c.cell / 2)
        return get('https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage', c.cache / f'dtm_{i}of{k}.tif',
                   params=dict(bbox=f'{w},{s},{e},{n}', bboxSR=4326, imageSR=4326, size=f'{round((xb - xa) / c.cell * c.mlat / c.mlon)},{c.rows}', format='tiff', pixelType='F32', interpolation='RSP_BilinearInterpolation', f='image'),
                   check=lambda r: r.content[:2] in (b'II', b'MM'))
    with ThreadPoolExecutor(4) as ex: files = [str(q) for q in ex.map(strip, range(k))]
    p = c.cache / 'dtm_sq.tif'; merge(files, dst_path=str(p))
    r = warp(str(p), out, c, c.cell); a = np.load(out)
    return f'dtm: {a.shape} {np.nanmin(a):.1f}..{np.nanmax(a):.1f} m'


def grid_target(c, step):
    from rasterio.transform import from_origin
    n, w = c.ll(c.x0 - step / 2, c.z0 - step / 2)
    return from_origin(w, n, step / c.mlon, step / c.mlat), (c.x1 - c.x0) // step + 1, (c.z1 - c.z0) // step + 1


def warp(url, out, c, step, resampling='bilinear'):
    if out.exists(): return f'{out.stem}: cached'
    import rasterio
    from rasterio.vrt import WarpedVRT
    from rasterio.enums import Resampling
    t, w, h = grid_target(c, step)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MULTIPLEX='YES', GDAL_HTTP_MAX_RETRY=4, GDAL_NUM_THREADS='ALL_CPUS'), rasterio.open(url) as src, \
         WarpedVRT(src, crs='EPSG:4326', transform=t, width=w, height=h, resampling=Resampling[resampling], nodata=float('nan') if src.dtypes[0] == 'float32' else None) as v:
        a = v.read(1)
    a = a.astype('f4'); a[(a < -500) | (a > 9000)] = np.nan; np.save(out, a)
    return f'{out.stem}: {a.shape} {np.nanmin(a):.1f}..{np.nanmax(a):.1f}'


HRDEM = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/9_2-mosaic-1m-{}.tif'
def dem_qc(c): return warp(HRDEM.format('dtm'), c.cache / 'dtm.npy', c, c.cell)
def dsm_qc(c): return warp(HRDEM.format('dsm'), c.cache / 'dsm.npy', c, 2)
def dtm2_qc(c): return warp(HRDEM.format('dtm'), c.cache / 'dtm2.npy', c, 2)


def quadkey(lat, lon, z):
    n = 2 ** z; x = int((lon + 180) / 360 * n); y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return ''.join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in range(z - 1, -1, -1))


def canopy(c):
    """Meta/WRI 1 m global canopy height; may straddle several quadkeys."""
    out = c.cache / 'chm.npy'
    if out.exists(): return 'chm: cached'
    w, s, e, n = c.box; keys = sorted({quadkey(a, b, 9) for a in (s, n) for b in (w, e)}); acc = None
    for k in keys:
        p = c.cache / f'chm_{k}.npy'; warp(f'https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{k}.tif', p, c, 2, 'max')
        a = np.nan_to_num(np.load(p)); acc = a if acc is None else np.maximum(acc, a)
    acc[acc > 90] = 0; np.save(out, acc)
    return f'chm: {keys} canopy>2m {100 * (acc > 2).mean():.0f}%'


def usgs_image(c):
    """USGS orthoimagery, regridded to our one-meter tiles."""
    from PIL import Image
    out = c.cache / 'ortho.npy'
    if out.exists(): return 'usgs: cached'
    url = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export'
    px = c.cfg.get('tilePixels', 1024)
    stride = max(1, 1024 // px)
    def tile(index):
        i, j = index
        cols, rows = min(stride, c.nx-i), min(stride, c.nz-j)
        n, w = c.ll(c.x0 + 1024*i, c.z0 + 1024*j)
        s, e = c.ll(c.x0 + 1024*(i+cols), c.z0 + 1024*(j+rows))
        params = dict(bbox=f'{w},{s},{e},{n}', bboxSR=4326, imageSR=4326,
                      size=f'{round(px*cols*c.mlat/c.mlon)},{px*rows}', format='jpg', f='image')
        path = get(url, c.cache / f'ground{i}_{j}.jpg', params=params, check=lambda r: r.content[:2] == bytes([255, 216]))
        with Image.open(path) as image:
            return i, j, np.asarray(image.convert('RGB').resize((px*cols, px*rows)))
    rgb = np.zeros((px*c.nz, px*c.nx, 3), dtype='uint8')
    with ThreadPoolExecutor(4) as ex:
        for i, j, data in ex.map(tile, [(i,j) for i in range(0,c.nx,stride) for j in range(0,c.nz,stride)]):
            rgb[j*px:j*px+data.shape[0], i*px:i*px+data.shape[1]] = data
    np.save(out, rgb)
    return f'USGS imagery: {c.nx * c.nz} tiles'


def naip(c):
    """Latest USDA NAIP aerial photos (public domain, 0.6 m) from the Planetary Computer, averaged onto the 1 m grid."""
    out = c.cache / 'ortho.npy'
    if out.exists(): return 'naip: cached'
    import rasterio, requests
    from affine import Affine
    from rasterio.enums import Resampling
    from rasterio.vrt import WarpedVRT
    found = requests.post('https://planetarycomputer.microsoft.com/api/stac/v1/search', json=dict(collections=['naip'], bbox=list(c.box), limit=60), timeout=60).json()['features']
    year = lambda f: f['properties']['datetime'][:4]; last = max(map(year, found)); use = [f for f in found if year(f) == last]
    token = requests.get('https://planetarycomputer.microsoft.com/api/sas/v1/token/naip', timeout=60).json()['token']
    W, H = c.x1 - c.x0, c.z1 - c.z0; n, w = c.ll(c.x0, c.z0); t = Affine(1 / c.mlon, 0, w, 0, -1 / c.mlat, n)
    def one(f):
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MULTIPLEX='YES', GDAL_HTTP_MAX_RETRY=4, GDAL_NUM_THREADS='4'), rasterio.open(f['assets']['image']['href'] + '?' + token) as d, \
             WarpedVRT(d, crs='EPSG:4326', transform=t, width=W, height=H, resampling=Resampling.average) as v: return v.read([1, 2, 3])
    rgb = np.zeros((3, H, W), 'u1')
    with ThreadPoolExecutor(3) as ex:
        for px in ex.map(one, use): m = px.max(0) > 0; rgb[:, m] = px[:, m]
    np.save(out, np.moveaxis(rgb, 0, 2))
    return f'naip: {last}, {len(use)} photos, coverage {100 * (rgb.max(0) > 0).mean():.0f}%'


def ortho_qc(c):
    """Ville de Montréal 2022 surface classification (CC BY 4.0, 0.3 m), one archive per borough, turned into ground color.
    The resources are named "Orthophoto" but hold classes read off the photos, not the photos themselves."""
    out = c.cache / 'ortho.npy'
    if out.exists(): return 'surfaces: cached'
    import rasterio
    from affine import Affine
    from rasterio.enums import Resampling
    from rasterio.vrt import WarpedVRT
    from scipy import ndimage as ndi
    p = get('https://donnees.montreal.ca/api/3/action/package_show', CACHE / 'mtl_surfaces.json', params={'id': 'surfaces-minerales-vegetales'})
    want = ('Ville-Marie', 'Plateau', 'Sud-Ouest', 'Outremont', 'Westmount', 'Côte-des-Neiges', 'Rosemont', 'Mont-Royal')
    res = [r for r in json.loads(p.read_text())['result']['resources'] if 'Orthophoto' in r['name'] and any(k in r['name'] for k in want)]
    W, H = 2 * (c.x1 - c.x0), 2 * (c.z1 - c.z0); n, w = c.ll(c.x0, c.z0); t = Affine(.5 / c.mlon, 0, w, 0, -.5 / c.mlat, n)
    def one(r):
        q = get(r['url'], CACHE / ('mtl_' + r['url'].split('/')[-1]), timeout=300); src = str(q)
        if q.suffix == '.zip':
            with zipfile.ZipFile(q) as z: src = f"/vsizip/{q}/{next(m for m in z.namelist() if m.lower().endswith(('.tif', '.tiff')))}"
        with rasterio.open(src) as d, WarpedVRT(d, crs='EPSG:4326', transform=t, width=W, height=H, resampling=Resampling.nearest) as v: return v.read(1)
    k = np.zeros((H, W), 'u1')
    with ThreadPoolExecutor(4) as ex:
        for a in ex.map(one, res): k = np.where(a > 0, a, k)
    covered = k > 0; np.save(c.cache / 'classes.npy', k)
    dark = (k <= 1) | (k == 11)                       # shadow and roofs take the class of the nearest visible ground
    k = k[tuple(ndi.distance_transform_edt(dark, return_distances=False, return_indices=True))]
    rng = np.random.default_rng(3); noise = lambda s: (lambda g: g / g.std())(ndi.zoom(ndi.gaussian_filter(rng.standard_normal((H // s + 2, W // s + 2)).astype('f4'), 1), s, order=1)[:H, :W])
    lut = np.zeros((256, 3), 'f4'); lut[4] = (92, 93, 96); lut[5] = (172, 168, 158); lut[8] = (150, 143, 134); lut[10] = (112, 128, 82); lut[13] = (96, 118, 66); lut[14] = (146, 141, 130); lut[2:4] = lut[6:8] = lut[9] = lut[12] = (140, 137, 128)
    amp = np.full(256, .05, 'f4'); amp[13] = .16; amp[14] = .11; amp[10] = .12; f = 1 + amp[k] * (.7 * noise(6) + .6 * noise(40)); rgb = lut[k] * f[..., None]
    warm = np.where(k == 13, noise(64), 0)[..., None] * np.array([9, 3, 0], 'f4'); rgb = (rgb + warm).clip(1, 255); rgb[~covered] = 0
    small = rgb.reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3)); np.save(out, small.round().astype('u1'))
    return f'surfaces: {len(res)} boroughs, coverage {100 * covered.mean():.0f}%'


def merc(lat, lon, z): n = 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def far(c, kind):
    """Wide backdrop: Terrarium heights and coarse imagery out to cfg.far meters."""
    R = c.cfg['far']; z = 10 if kind == 'h' else (12 if c.cfg['sources'] == 'us' else 11)
    n, w = c.ll(-R, -R); s, e = c.ll(R, R); x0, y0 = map(int, merc(n, w, z)); x1, y1 = map(int, merc(s, e, z)); d = c.cache / 'far'; d.mkdir(exist_ok=True)
    def one(t):
        x, y = t
        u = {'h': f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'}.get(kind) or (
            f'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}' if c.cfg['sources'] == 'us'
            else f'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg')
        try: get(u, d / f'{kind}_{z}_{x}_{y}.img', timeout=30, tries=3); return 1
        except Exception: return 0
    ts = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    with ThreadPoolExecutor(8) as ex: ok = sum(ex.map(one, ts))
    (d / f'{kind}.json').write_text(json.dumps(dict(z=z, x0=x0, x1=x1, y0=y0, y1=y1)))
    return f'far {kind}: {ok}/{len(ts)} tiles z{z}'


def jobs(c):
    us = c.cfg['sources'] == 'us'
    js = [('osm ' + t, osm, c, t) for t in OSM] + [('overture', overture, c), ('far h', far, c, 'h'), ('far i', far, c, 'i')]
    if us: js += [('dtm', dem_us, c), ('chm', canopy, c), ('imagery', usgs_image if c.cfg.get('imagery') == 'usgs' else naip, c)]
    else: js += [('dtm', dem_qc, c), ('dsm', dsm_qc, c), ('dtm2', dtm2_qc, c), ('ortho', ortho_qc, c)]
    return js


if __name__ == '__main__':
    t0 = time.time(); bad = 0
    with ThreadPoolExecutor(14) as ex:
        fs = {ex.submit(j[1], *j[2:]): (j[2].id, j[0]) for cid in sys.argv[1:] for j in jobs(City(cid))}
        for f in as_completed(fs):
            cid, name = fs[f]
            try:
                r = f.result()
                if r: print(f'[{time.time() - t0:5.0f}s] {cid:13s} {r}', flush=True)
            except Exception as e: bad += 1; print(f'[{time.time() - t0:5.0f}s] {cid:13s} FAILED {name}: {type(e).__name__} {str(e)[:160]}', flush=True)
    print('done, failures:', bad); sys.exit(bool(bad))
