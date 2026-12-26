from cities.chicagoland import trees, water, buildings, roads, imagery, far_height, far_image

def buildings_raw(c, raw):
    """The Art Institute is mapped as one outline around several mapped buildings: cut those out of it."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    ids = {'w765296570', 'w765296577', 'w765296578', 'w1425669058'}
    inner = unary_union([b['g'] for b in raw if b['i'] in ids]).buffer(1.5)
    for b in raw:
        if b['i'] == 'r1870546':
            g = b['g'].difference(inner); b['g'] = max(getattr(g, 'geoms', [g]), key=lambda p: p.area)
            if b['g'].interiors: b['g'] = Polygon(b['g'].exterior, [h for h in b['g'].interiors if Polygon(h).area > 40])
    return raw
