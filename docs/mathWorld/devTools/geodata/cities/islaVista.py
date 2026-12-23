"""Data corrections for UC Santa Barbara and Isla Vista. Tree helpers come from santaBarbara.py."""
import importlib.util
import pathlib
import numpy as np
from scipy import ndimage as ndi
from shapely.geometry import LineString, Polygon

_s = importlib.util.spec_from_file_location('hooks_santaBarbara', pathlib.Path(__file__).with_name('santaBarbara.py'))
sb = importlib.util.module_from_spec(_s); _s.loader.exec_module(sb)
SP, dec = sb.SP, sb.dec


def trees(c, T, ft):
    rng = np.random.default_rng(1909); chm = np.load(c.cache / 'chm.npy').astype('f4'); dtm = np.load(c.cache / 'height.npy'); S = chm.shape
    poly = lambda kinds: [Polygon(dec(a['p'])).buffer(0) for a in ft['areas'] if a['k'] in kinds and len(a['p']) >= 6]
    wild, wood, marsh = poly(('scrub', 'heath', 'grassland')), poly(('wood', 'forest')), poly(('wetland',)); water = [Polygon(dec(w['p'])).buffer(0) for w in ft['water']]
    drive = [LineString(dec(r['p'])) for r in ft['roads'] if r['c'] in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified') and len(r['p']) >= 4]
    dS, dF, dM, dL = (sb.distance_to(c, S, g) for g in (drive, wood, marsh, water))
    near_street = lambda x, z: sb.grid_at(c, dS, np.array([x]), np.array([z]))[0] < 12
    px, pz, ph, ps = sb.palms(c, chm, rng, lambda x, z, avenue: avenue or (x < -400 and near_street(x, z))); T = sb.drop_near(T, px, pz, 3.4)

    x, z, h = T['x'], T['z'], T['h']; n = len(x); fr, ms, lg = (sb.grid_at(c, g, x, z) for g in (dF, dM, dL))
    sp = sb.size_mix(h, rng, dict(broadleaf=3, ficus=2, olive=1.6, oak=1.5, jacaranda=.25, willow=.8), dict(broadleaf=2, ficus=2, eucalyptus=1.6, oak=1.6, pine=1.4, cypress=1, willow=.7, jacaranda=.25), dict(eucalyptus=6, pine=2, cypress=1.4, starpine=.4))
    def put(m, s): sp[m] = s[m] if isinstance(s, np.ndarray) else SP[s]
    campus = (x > -460) & (z > -760) & (z < 860)
    put(campus, sb.size_mix(h, rng, dict(ficus=2, oak=2, olive=1.4, broadleaf=3, jacaranda=.3), dict(eucalyptus=2.4, pine=2, ficus=1.6, oak=1.6, sycamore=.8, jacaranda=.25, cypress=.8), dict(eucalyptus=7, pine=2, cypress=1, starpine=.4)))
    put((fr < 4) & (h > 6), 'eucalyptus')                                               # Ellwood and Coal Oil Point groves
    put((x < -2900) & (h > 8), 'eucalyptus')
    put((ms < 6) & (h < 9), sb.pick(rng, n, dict(willow=4, shrub=3, oak=.6)))
    shore = (lg < 30) & (z > 350) & campus; put(shore & (h > 6), sb.pick(rng, n, dict(cypress=4, eucalyptus=4, pine=1))); put(shore & (h <= 6), sb.pick(rng, n, dict(shrub=3, willow=2, olive=1)))
    bluff = (z > 560) & (x > -300); put(bluff & (h > 5), sb.pick(rng, n, dict(cypress=5, eucalyptus=3)))
    T['sp'] = sp; T = sb.tag_nearby(T, sb.osm_trees(c)); T = sb.join(T, px, pz, ph, ps)
    sx, sz, sh = sb.scatter(rng, [g for g in wild if g.area < 60000], 6.5, 1.0, 2.2); T = sb.join(T, sx, sz, sh, SP['shrub'], np.clip(sh * .9, .6, 3))
    clear = np.hypot(T['x'] - 17, T['z'] - 755.5) < 14.5                                 # the labyrinth
    clear |= (np.abs(T['x'] - 124) < 11) & (T['z'] > 78) & (T['z'] < 98)                 # chalkboards at South Hall
    clear |= (np.abs(T['z'] - 99) < 5) & (T['x'] > -462) & (T['x'] < -372)                # Pardall Tunnel and its bicycle lane
    return {k: v[~clear] for k, v in T.items()}
