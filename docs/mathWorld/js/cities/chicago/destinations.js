/** Arrival points from Hyde Park to Evanston, by map section. `heading` is the compass bearing faced on arrival. */
const stop = (name, lat, lon, heading, description, type = 'city') => ({ name, lat, lon, heading, description, type });

export const tables = {
    chicago: {
        millenniumPark: stop('Chicago · Millennium Park', 41.88268, -87.62306, 270, 'Cloud Gate, Crown Fountain and the Michigan Avenue streetwall'),
        chicagoAthletic: stop('Chicago Athletic Association', 41.88160, -87.62439, 276, 'Venetian Gothic clubhouse on Michigan Avenue; walk in'),
        chicagoRiver: stop('Chicago River · Michigan Avenue Bridge', 41.88795, -87.62606, 52, 'The Wrigley Building, Tribune Tower and the river canyon'),
        chicagoLoop: stop('The Loop · State and Lake', 41.88592, -87.62792, 160, 'The Chicago Theatre under the elevated tracks', 'urban'),
        navyPier: stop('Navy Pier', 41.89108, -87.60790, 18, 'The Centennial Wheel and the skyline from the lake'),
        museumCampus: stop('Museum Campus', 41.86670, -87.61207, 308, 'The Field Museum, Shedd Aquarium and Adler Planetarium')
    },
    lincolnPark: {
        ovenGrinder: stop('Chicago Pizza and Oven Grinder Co.', 41.92074, -87.63747, 64, 'Pizza pot pies in a Lincoln Park brownstone; walk in', 'urban'),
        lincolnPark: stop('Lincoln Park · South Pond', 41.91800, -87.63311, 158, 'The skyline across the prairie pond', 'nature'),
        wrigleyField: stop('Wrigley Field', 41.94715, -87.65645, 30, 'Clark and Addison, home of the Cubs since 1916', 'landmark')
    },
    uptown: {
        uptownChicago: stop('Uptown · Green Mill', 41.96905, -87.65955, 318, 'Jazz-age theaters and ballrooms at Broadway and Lawrence', 'urban'),
        montroseHarbor: stop('Montrose Point', 41.96293, -87.63609, 168, 'A hook of prairie and beach with the skyline to the south', 'nature')
    },
    rogersPark: {
        loyolaChicago: stop('Rogers Park · Loyola University', 41.99990, -87.65680, 120, 'Madonna della Strada Chapel on the lakeshore')
    },
    evanston: {
        northwestern: stop('Northwestern University · The Arch', 42.05085, -87.67745, 20, 'The south gate of campus on Sheridan Road'),
        northwesternMath: stop('Northwestern · Lunt Hall', 42.05452, -87.67573, 300, 'The mathematics department, north of Deering Meadow', 'landmark'),
        lakefill: stop('Northwestern · Lakefill', 42.05230, -87.67006, 162, 'The campus built out into Lake Michigan, with the Loop on the horizon', 'nature'),
        evanstonDowntown: stop('Evanston · Fountain Square', 42.04788, -87.68196, 4, 'Downtown Evanston at Davis and Sherman', 'urban'),
        bahaiTemple: stop('Wilmette · Bahá’í House of Worship', 42.07400, -87.68429, 0, 'The lace-like white dome at the end of Sheridan Road’s run through Evanston', 'landmark')
    },
    nearSouth: {
        crownHall: stop('Illinois Tech · Crown Hall', 41.83280, -87.62720, 0, 'Mies van der Rohe’s glass hall on his own campus', 'landmark')
    },
    hydePark: {
        uchicago: stop('University of Chicago · Main Quadrangles', 41.78977, -87.59968, 176, 'Collegiate Gothic courts, with the mathematics department in Eckhart Hall'),
        midway: stop('Midway Plaisance · Rockefeller Chapel', 41.78788, -87.59712, 8, 'The mile-long lawn left from the 1893 World’s Fair'),
        robieHouse: stop('Robie House', 41.78964, -87.59562, 310, 'Frank Lloyd Wright’s long, low prairie house of 1910', 'landmark'),
        scienceIndustry: stop('Museum of Science and Industry', 41.79210, -87.58290, 180, 'The last palace of the 1893 fair, on Jackson Park', 'landmark'),
        promontoryPoint: stop('Promontory Point', 41.79672, -87.57619, 338, 'Limestone steps into the lake and the skyline to the north', 'nature')
    }
};
