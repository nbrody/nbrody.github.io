"""Estimated vegetation for the Santa Barbara coastal plain, corrected by mapped species."""
import numpy as np
from cities import santaBarbara as sb


def trees(c, T, ft):
    rng = np.random.default_rng(4167)
    x, z, height, species = sb.palms(c, np.load(c.cache / 'chm.npy'), rng, lambda x, z, avenue: avenue)
    T = sb.drop_near(T, x, z, 3.4)
    T['sp'] = sb.size_mix(T['h'], rng,
        dict(shrub=3, broadleaf=4, oak=2, olive=1),
        dict(oak=4, broadleaf=3, sycamore=1, jacaranda=1, pine=1),
        dict(eucalyptus=5, sycamore=2, pine=1, starpine=1))
    return sb.join(sb.tag_nearby(T, sb.osm_trees(c)), x, z, height, species)
