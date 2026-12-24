"""Tree species for Felton: second-growth redwoods, with sycamore and maple along the river and oaks on the sunny side."""
import numpy as np
from scipy import ndimage as ndi
from shapely.geometry import LineString, Polygon


def trees(c, T, ft):
    from build import SPECIES, rasterize
    S = {n: i for i, n in enumerate(SPECIES)}; rng = np.random.default_rng(1892); H = np.load(c.cache / 'height.npy')
    x, z, h = T['x'], T['z'], T['h']; n = len(x); u = rng.random(n); sp = np.full(n, S['redwood'], 'u1')
    dec = lambda r: np.cumsum(np.asarray(r).reshape(-1, 2), 0) / 10
    poly = lambda a: Polygon(dec(a['p'])).buffer(0)
    at = lambda g, s: g[np.clip(((z - c.z0) / s).round().astype(int), 0, g.shape[0] - 1), np.clip(((x - c.x0) / s).round().astype(int), 0, g.shape[1] - 1)]
    river = rasterize(c, [LineString(dec(w['p'])).buffer(8 if w['k'] == 'river' else 2.5) for w in ft['lines'] if w['k'] in ('river', 'stream') and len(w['p']) >= 4], 3).astype(bool); bank = at(ndi.distance_transform_edt(~river) * 3, 3)
    town = at(rasterize(c, [poly(b).buffer(26) for b in ft['buildings']], 3), 3).astype(bool); south = at(np.gradient(ndi.gaussian_filter(H, 2), 3)[0], 3) < -.12     # ground falling toward the south

    def assign(mask, mix):
        t = np.cumsum(list(mix.values())); t = t / t[-1]; k = np.array([S[q] for q in mix], 'u1'); sp[mask] = k[np.searchsorted(t, u[mask], side='right').clip(0, len(k) - 1)]
    assign(h < 6, {'broadleaf': .3, 'shrub': .3, 'oak': .2, 'maple': .1, 'redwood': .1})
    assign((h >= 6) & (h < 16), {'redwood': .36, 'oak': .3, 'maple': .14, 'broadleaf': .14, 'conifer': .06})
    assign((h >= 16) & (h < 26), {'redwood': .68, 'conifer': .14, 'oak': .1, 'maple': .08})
    assign(h >= 26, {'redwood': .9, 'conifer': .1})
    assign(town & (h < 12), {'broadleaf': .34, 'oak': .22, 'maple': .18, 'redwood': .14, 'olive': .06, 'birch': .06})
    assign(south & ~town & (h < 18), {'oak': .56, 'redwood': .2, 'broadleaf': .16, 'pine': .08})
    assign((bank < 14) & (h < 24), {'sycamore': .36, 'willow': .24, 'maple': .26, 'broadleaf': .14})
    T['sp'] = sp; print('felton trees', n, {SPECIES[i]: int(k) for i, k in enumerate(np.bincount(sp, minlength=len(SPECIES))) if k}); return T
