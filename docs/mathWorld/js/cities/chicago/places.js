/** Short notes about places that have no model of their own, by map section. */
const spot = (name, lat, lon, radius, description, more) => ({ name, at: [lat, lon], radius, description, ...more });

export default {
    chicago: [
        spot('State Street', 41.88385, -87.62775, 16, '“That great street.” Marshall Field’s clock still hangs over the corner of State and Washington.'),
        spot('The Rookery', 41.87908, -87.63220, 20, 'Burnham and Root, 1888. Frank Lloyd Wright redid its glass-roofed light court in 1905.'),
        spot('Daley Plaza', 41.88355, -87.63022, 34, 'The Cor-Ten courthouse and its plaza, home since 1967 of a fifteen-meter Picasso that the artist never named.'),
        spot('Chicago Riverwalk', 41.88690, -87.62950, 30, 'The south bank between Lake Shore Drive and Lake Street. In 1900 engineers reversed the river, so it flows away from the lake.', { tall: 14 }),
        spot('Oak Street Beach', 41.90270, -87.62210, 60, 'Sand below the Drake Hotel and the Gold Coast, with the Lakefront Trail running past.')
    ],
    lincolnPark: [
        spot('Lincoln Park South Pond', 41.91660, -87.63340, 40, 'Restored as a prairie pond in 2010, a stopover for migrating birds a few steps from the free zoo.'),
        spot('2122 North Clark Street', 41.92045, -87.63790, 14, 'The garage of the St. Valentine’s Day Massacre stood here in 1929. It was torn down in 1967; the lot across from the Oven Grinder is a lawn now.'),
        spot('Lincoln Park Conservatory', 41.92390, -87.63540, 40, 'Glasshouses of 1895 for palms, ferns and orchids.'),
        spot('Belmont Harbor', 41.94240, -87.63900, 60, 'Sailboats in the summer, and the Lakefront Trail all around.')
    ],
    uptown: [
        spot('Aragon Ballroom', 41.96940, -87.65820, 26, 'A 1926 dance hall built to look like a Spanish courtyard under the stars.'),
        spot('Graceland Cemetery', 41.95700, -87.66150, 80, 'Louis Sullivan, Daniel Burnham and Mies van der Rohe are all buried here.'),
        spot('Montrose Point', 41.96330, -87.63330, 50, 'The “Magic Hedge” draws more than three hundred kinds of migrating birds.')
    ],
    rogersPark: [
        spot('Loyola University Chicago', 42.00000, -87.65750, 60, 'The Lake Shore campus of a Jesuit university founded in 1870.')
    ],
    evanston: [
        spot('Fountain Square', 42.04810, -87.68160, 24, 'The center of downtown Evanston, where Sherman, Orrington and Davis meet.'),
        spot('Lunt Hall', 42.05480, -87.67636, 24, 'Home of Northwestern’s mathematics department.')
    ],
    nearSouth: [
        spot('Victory Monument', 41.83120, -87.61690, 18, 'Bronzeville’s memorial to the Eighth Regiment, African American soldiers who fought in France in the First World War.')
    ],
    hydePark: [
        spot('Midway Plaisance', 41.78700, -87.59900, 70, 'The amusement strip of the 1893 World’s Fair, home of the first Ferris wheel, which stood eighty meters tall.'),
        spot('Eckhart Hall', 41.79028, -87.59859, 30, 'Home of the mathematics department since 1930. André Weil, Shiing-Shen Chern, Antoni Zygmund and Saunders Mac Lane all taught here in Marshall Stone’s time.'),
        spot('Ryerson Physical Laboratory', 41.79029, -87.59919, 28, 'Robert Millikan measured the charge of the electron here with drops of oil.'),
        spot('Promontory Point', 41.79560, -87.57600, 60, 'Alfred Caldwell’s meadow and limestone steps, finished in 1937.')
    ]
};
