"""Approximate woodland composition from canopy height, not individual tree identifications."""
import numpy as np

def trees(c, T, ft):
    rng = np.random.default_rng(834)
    h = T['h']
    inland = c.id in ('carmelValley', 'santaLucia')
    forest = c.id in ('bigSur', 'mcWay', 'bixby')
    T['sp'] = np.where(h < 5, 11, np.where(rng.random(len(h)) < (.8 if inland else .34), 1, 0))
    if not inland:
        tall = h > 11
        T['sp'][tall] = rng.choice([1, 5, 9], tall.sum(), p=[.12, .34, .54])
        if forest:
            T['sp'][h > 18] = 3
    T['r'] = np.minimum(T['r']*1.28, 8)
    return T
