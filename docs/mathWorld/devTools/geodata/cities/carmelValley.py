from cities.centralCoast import trees


def buildings_raw(c, buildings):
    # Ignore an anomalous 300 m height on a two-storey house.
    for b in buildings:
        if b['i'] == 'w1095265209':
            b['t'].update({'height': '7.4'})
    return buildings
