"""Canopy-height classes, with species corrections from mapped street trees."""
import numpy as np
from cities import santaBarbara as sb

def trees(c, T, ft):
    rng = np.random.default_rng(1717)
    T['sp'] = sb.size_mix(T['h'], rng,
        dict(shrub=2, broadleaf=6, olive=1, oak=2),
        dict(oak=4, broadleaf=5, sycamore=2, pine=1),
        dict(eucalyptus=4, sycamore=2, pine=3, starpine=4))
    x, z, h, s = sb.palms(c, np.load(c.cache / 'chm.npy'), rng, lambda x, z, avenue: avenue)
    return sb.join(sb.tag_nearby(sb.drop_near(T, x, z, 3.4), sb.osm_trees(c)), x, z, h, s)
