"""Shared pieces of the MathWorld city geodata pipeline: grids, projection, cached downloads."""
import hashlib, json, math, os, pathlib, time
import requests

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'assets' / 'cities'
CACHE = pathlib.Path(os.environ.get('GEODATA_CACHE', pathlib.Path.home() / '.cache' / 'mathworld-geodata'))
UA = {'User-Agent': 'mathworld-geodata/1.0'}
CITIES = json.loads((HERE / 'cities.json').read_text())


class City:
    """Local frame: x = meters east, z = meters SOUTH of the origin (three.js, -z is north)."""
    def __init__(self, cid):
        c = CITIES[cid]
        self.id, self.cfg = cid, c
        self.south, self.west, self.north, self.east = c['bbox']
        self.lat0, self.lon0 = c['origin']
        p = math.radians(c.get('projectionLat', self.lat0))
        self.mlat = 111132.954 - 559.822 * math.cos(2 * p) + 1.175 * math.cos(4 * p)
        self.mlon = 111412.84 * math.cos(p) - 93.5 * math.cos(3 * p)
        self.cell = c.get('cell', 3)
        x0, z0 = self.xz(self.north, self.west)
        x1, z1 = self.xz(self.south, self.east)
        # Whole 1024 m imagery tiles, grown outwards from the requested box.
        T = 1024
        self.nx, self.nz = math.ceil((x1 - x0) / T), math.ceil((z1 - z0) / T)
        gx, gz = (self.nx * T - (x1 - x0)) / 2, (self.nz * T - (z1 - z0)) / 2
        self.x0, self.z0 = round(x0 - gx), round(z0 - gz)
        if c.get("projectionLat") is not None:
            self.x0, self.z0 = (round(a / self.cell) * self.cell for a in (self.x0, self.z0))
        self.x1, self.z1 = self.x0 + self.nx * T, self.z0 + self.nz * T
        self.cols, self.rows = (self.x1 - self.x0) // self.cell + 1, (self.z1 - self.z0) // self.cell + 1
        n, w = self.ll(self.x0, self.z0); s, e = self.ll(self.x1, self.z1)
        self.box = (w, s, e, n)            # lon/lat of the padded area
        self.cache = CACHE / cid; self.cache.mkdir(parents=True, exist_ok=True)
        self.out = OUT / cid; self.out.mkdir(parents=True, exist_ok=True)

    def xz(self, lat, lon): return (lon - self.lon0) * self.mlon, -(lat - self.lat0) * self.mlat
    def ll(self, x, z): return self.lat0 - z / self.mlat, self.lon0 + x / self.mlon


def get(url, path, params=None, data=None, tries=5, timeout=90, check=None):
    """Download once into the cache. Retries with backoff; never leaves a partial file behind."""
    path = pathlib.Path(path)
    if path.exists() and path.stat().st_size: return path
    urls = url if isinstance(url, list) else [url]
    for i in range(tries):
        try:
            u = urls[i % len(urls)]
            r = requests.post(u, data=data, headers=UA, timeout=timeout) if data else requests.get(u, params=params, headers=UA, timeout=timeout)
            r.raise_for_status()
            if check and not check(r): raise ValueError('unexpected content: ' + r.text[:120])
            tmp = path.with_suffix(path.suffix + '.part'); tmp.write_bytes(r.content); tmp.rename(path)
            return path
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(1.5 * 2 ** i)
