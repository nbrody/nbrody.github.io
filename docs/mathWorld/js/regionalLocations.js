/**
 * Regional Locations
 *
 * Hierarchy (see atlas.js LOCATION_TREE for the navigation structure):
 *   world
 *     northAmerica
 *       western
 *         norcal
 *           bayArea      (cluster of Bay Area cities)
 *             berkeley, sanFrancisco, oakland, paloAlto
 *           santaCruz    (cluster of SC-area locations; children live in santaCruz/locations.js)
 *         socal
 *           santaBarbara
 *             islaVista, ucsb, downtownSB
 *           la
 *             venice, santaMonica, malibu, ucla, laguna
 *         arizona
 *           sedona
 *       illinois → chicago, chillicothe
 *       caribbean → barbuda
 *       (other states and countries)
 *     (other continents – placeholders)
 *
 * `scaleLevel` is a loose label for the zoom stage at which the marker is shown.
 */
import { cityLocations } from './cities/index.js';

export const REGIONAL_LOCATIONS = {
    // === CONTINENTS ===
    northAmerica: {
        name: 'North America',
        description: 'Explore locations across North America',
        lat: 45, lon: -100,
        type: 'continent',
        hasContent: false,
        scaleLevel: 'continent'
    },
    eurasia: {
        name: 'Eurasia', description: 'Coming soon',
        lat: 50, lon: 40, type: 'continent', hasContent: false, scaleLevel: 'continent'
    },
    southAmerica: {
        name: 'South America', description: 'Coming soon',
        lat: -20, lon: -60, type: 'continent', hasContent: false, scaleLevel: 'continent'
    },
    africa: {
        name: 'Africa', description: 'Coming soon',
        lat: 10, lon: 20, type: 'continent', hasContent: false, scaleLevel: 'continent'
    },
    australia: {
        name: 'Australia', description: 'Coming soon',
        lat: -25, lon: 135, type: 'continent', hasContent: false, scaleLevel: 'continent'
    },

    // === REGIONS (large North American zones) ===
    western: {
        name: 'Western US',
        description: 'California, Arizona and the western landscapes',
        lat: 37.0, lon: -120.0,
        type: 'region',
        hasContent: false,
        scaleLevel: 'region'
    },

    // State-level placeholders (not currently wired into the tree beneath a region)
    newYork: {
        name: 'New York', description: 'Coming soon',
        lat: 40.7128, lon: -74.0060, type: 'state', hasContent: false, scaleLevel: 'state'
    },
    texas: {
        name: 'Texas', description: 'Coming soon',
        lat: 31.9686, lon: -99.9018, type: 'state', hasContent: false, scaleLevel: 'state'
    },
    britishColumbia: {
        name: 'British Columbia', description: 'Coming soon',
        lat: 53.7267, lon: -127.6476, type: 'province', hasContent: false, scaleLevel: 'state'
    },
    florida: {
        name: 'Florida', description: 'Coming soon',
        lat: 27.6648, lon: -81.5158, type: 'state', hasContent: false, scaleLevel: 'state'
    },

    // === SUB-REGIONS (within Western) ===
    norcal: {
        name: 'Northern California',
        description: 'Bay Area, Santa Cruz, and beyond',
        lat: 37.4, lon: -121.8,
        type: 'region',
        hasContent: false,
        scaleLevel: 'subregion'
    },
    socal: {
        name: 'Southern California',
        description: 'Santa Barbara, LA and beyond',
        lat: 34.3, lon: -118.5,
        type: 'region',
        hasContent: false,
        scaleLevel: 'subregion'
    },
    arizona: {
        name: 'Arizona',
        description: 'Red-rock country, mesas, canyons and desert sky',
        lat: 34.87, lon: -111.76,
        type: 'state',
        hasContent: false,
        scaleLevel: 'subregion'
    },

    nevada: {
        name: 'Nevada', description: 'Desert landscapes and Las Vegas',
        lat: 38.8, lon: -116.4, type: 'state', hasContent: false, scaleLevel: 'subregion'
    },

    // === CITY CLUSTERS (within NorCal / SoCal) ===
    bayArea: {
        name: 'Bay Area',
        description: 'San Francisco Bay region',
        lat: 37.75, lon: -122.40,
        type: 'cityCluster',
        hasContent: false,
        scaleLevel: 'cityCluster'
    },
    santaCruz: {
        name: 'Santa Cruz',
        description: 'Surf city on the Monterey Bay',
        lat: 36.9741, lon: -122.0308,
        type: 'cityCluster',
        hasContent: true,
        scaleLevel: 'cityCluster'
    },
    santaBarbara: {
        name: 'Santa Barbara',
        description: 'Goleta, UCSB, downtown Santa Barbara and Montecito',
        lat: 34.4208, lon: -119.6982,
        type: 'cityCluster',
        hasContent: false,
        scaleLevel: 'cityCluster'
    },
    la: {
        name: 'Los Angeles',
        description: 'Greater LA basin',
        lat: 34.0522, lon: -118.2437,
        type: 'cityCluster',
        hasContent: false,
        scaleLevel: 'cityCluster'
    },

    // === CITIES / DESTINATIONS (leaves, except where noted) ===
    // Bay Area
    berkeley: {
        name: 'Berkeley · campus walk',
        description: 'Begin at Dwight & Telegraph — walk up Telegraph Ave to Sproul Plaza, Sather Gate, and the Campanile',
        lat: 37.8719, lon: -122.2578,
        type: 'city',
        hasContent: true,
        scaleLevel: 'city'
    },
    sanFrancisco: {
        name: 'San Francisco · Ferry Building', description: 'Explore the Embarcadero and San Francisco Bay',
        lat: 37.7955487, lon: -122.3934746,
        type: 'city', hasContent: true, scaleLevel: 'city'
    },
    carmelArea: {
        name:'Carmel & Carmel Valley', description:'From Ocean Avenue to the Santa Lucia Preserve',
        lat:36.51, lon:-121.835, type:'cityCluster', hasContent:false, scaleLevel:'cityCluster'
    },
    bigSurCoast: {
        name:'Big Sur', description:'Highway 1 from Garrapata to Esalen',
        lat:36.296, lon:-121.833, type:'cityCluster', hasContent:false, scaleLevel:'cityCluster'
    },
    ...cityLocations('carmel'),
    ...cityLocations('carmelValley'),
    ...cityLocations('santaLucia'),
    ...cityLocations('bixby'),
    ...cityLocations('pointSur'),
    ...cityLocations('bigSur'),
    ...cityLocations('mcWay'),
    monterey: {
        name: 'Monterey · Cannery Row', description: 'Explore Cannery Row and the Monterey Bay waterfront',
        lat: 36.618293, lon: -121.9013432,
        type: 'city', hasContent: true, scaleLevel: 'city'
    },
    eastBay: {
        name: 'Oakland & Berkeley', description: 'Walk from Lake Merritt along Telegraph to UC Berkeley',
        lat: 37.839, lon: -122.26,
        type: 'cityCluster', hasContent: false, scaleLevel: 'cityCluster'
    },
    ...cityLocations('eastBay'),
    paloAlto: {
        name: 'Palo Alto', description: 'Coming soon',
        lat: 37.4419, lon: -122.1430,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },

    // Santa Barbara area
    ...cityLocations('santaBarbara'),
    ...cityLocations('goleta'),
    ...cityLocations('hopeRanch'),
    ...cityLocations('montecito'),
    ...cityLocations('islaVista'),

    // LA area
    topanga: {
        name: 'Topanga Canyon',
        description: 'Rustic S-curve town in the Santa Monica Mountains — Country Store, Theatricum Botanicum, oak-lined creek along CA-27',
        lat: 34.0934, lon: -118.6020,
        type: 'landmark',
        hasContent: true,
        scaleLevel: 'city'
    },
    ucla: {
        name: 'UCLA', description: 'Coming soon',
        lat: 34.0689, lon: -118.4452,
        type: 'campus', hasContent: false, scaleLevel: 'city'
    },
    ...cityLocations('santaMonica'),
    lagunaBeach: {
        name: 'Laguna Beach', description: 'Crescent Bay, Main Beach and South Laguna',
        lat: 33.525, lon: -117.772,
        type: 'cityCluster', hasContent: false, scaleLevel: 'cityCluster'
    },
    ...cityLocations('lagunaBeach'),

    // Arizona
    sedona: {
        name: 'Sedona',
        description: 'Red Rock Crossing, Oak Creek, Cathedral Rock spires, junipers and desert trails',
        lat: 34.8244629, lon: -111.8062666,
        type: 'nature',
        hasContent: true,
        scaleLevel: 'city'
    },

    // Las Vegas
    vegas: {
        name: 'The LINQ & Sphere',
        description: 'Explore the LINQ promenade and the Sphere in Las Vegas',
        lat: 36.1182, lon: -115.1714, type: 'landmark', hasContent: true, scaleLevel: 'city'
    },

    // === COUNTRY / REGIONAL FOLDERS ===
    canada: {
        name: 'Canada', description: 'Rockies, great lakes, and wide wild north',
        lat: 56.1304, lon: -106.3468,
        type: 'country', hasContent: false, scaleLevel: 'region'
    },
    mexico: {
        name: 'Mexico', description: 'Baja peninsula, Yucatán, and the capital',
        lat: 23.6345, lon: -102.5528,
        type: 'country', hasContent: false, scaleLevel: 'region'
    },
    caribbean: {
        name: 'Caribbean', description: 'Islands and coastal landscapes',
        lat: 18, lon: -64,
        type: 'region', hasContent: false, scaleLevel: 'region'
    },
    europe: {
        name: 'Europe', description: 'Coming soon',
        lat: 50.0, lon: 5.0,
        type: 'region', hasContent: false, scaleLevel: 'subregion'
    },
    asia: {
        name: 'Asia', description: 'Coming soon',
        lat: 30.0, lon: 100.0,
        type: 'region', hasContent: false, scaleLevel: 'subregion'
    },
    brazil: {
        name: 'Brazil', description: 'Coming soon',
        lat: -10.0, lon: -55.0,
        type: 'country', hasContent: false, scaleLevel: 'region'
    },
    illinois: {
        name: 'Illinois', description: 'Chicago and the Illinois River valley',
        lat: 40.0, lon: -89.0,
        type: 'state', hasContent: false, scaleLevel: 'state'
    },
    idaho: {
        name: 'Idaho', description: 'Coming soon',
        lat: 44.0682, lon: -114.7420,
        type: 'state', hasContent: false, scaleLevel: 'state'
    },
    hawaii: {
        name: 'Hawaii', description: 'Coming soon',
        lat: 20.7984, lon: -156.0000,
        type: 'state', hasContent: false, scaleLevel: 'state'
    },

    // === PLACEHOLDER LEAVES (locked — coming soon) ===

    // Northern California
    stanford: {
        name: 'Stanford · Main Quad', description: 'Memorial Church, the arcades and Hoover Tower',
        lat: 37.42692, lon: -122.17052,
        type: 'campus', hasContent: true, scaleLevel: 'city'
    },
    yosemite: {
        name: 'Yosemite', description: 'Coming soon — granite walls, waterfalls, and sequoias',
        lat: 37.8651, lon: -119.5383,
        type: 'nature', hasContent: false, scaleLevel: 'region'
    },

    // Other US
    nyc: {
        name: 'New York City', description: 'Coming soon — Manhattan skyline and Central Park',
        lat: 40.7128, lon: -74.0060,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },
    chicago: {
        name: 'Chicago', description: 'The Loop, the lakefront and north to Lincoln Park',
        lat: 41.8918, lon: -87.6262,
        type: 'cityCluster', hasContent: false, scaleLevel: 'cityCluster'
    },
    ...cityLocations('chicago'),
    ...cityLocations('lincolnPark'),
    ...cityLocations('uptown'),
    ...cityLocations('rogersPark'),
    ...cityLocations('evanston'),
    ...cityLocations('nearSouth'),
    ...cityLocations('hydePark'),
    malibu: {
        name: 'Malibu · Point Dume', description: 'Coastal bluffs, beach and Pacific views',
        lat: 34.0023179, lon: -118.8062573,
        type: 'nature', hasContent: true, scaleLevel: 'city'
    },
    russianRiver: {
        name: 'Russian River · Guerneville', description: 'Redwoods, riverbanks and a historic bridge',
        lat: 38.50000, lon: -122.99417,
        type: 'nature', hasContent: true, scaleLevel: 'city'
    },
    chillicothe: {
        name: 'Chillicothe · Three Sisters Park', description: 'Festival meadows and the Illinois River valley',
        lat: 40.893847, lon: -89.503581,
        type: 'nature', hasContent: true, scaleLevel: 'city'
    },
    barbuda: {
        name: 'Barbuda · Coco Point', description: 'Pale sand, coastal palms and Caribbean water',
        lat: 17.549845, lon: -61.766146,
        type: 'nature', hasContent: true, scaleLevel: 'city'
    },
    boise: {
        name: 'Boise · Boise State', description: 'Campus paths, the Interactive Learning Center and Boise River',
        lat: 43.60488, lon: -116.20634,
        type: 'campus', hasContent: true, scaleLevel: 'city'
    },
    maui: {
        name: 'Maui', description: 'Coming soon — Haleakalā, Road to Hāna, and the beaches',
        lat: 20.7984, lon: -156.3319,
        type: 'nature', hasContent: false, scaleLevel: 'city'
    },

    // Canada
    banff: {
        name: 'Banff', description: 'Coming soon — Canadian Rockies, glacial lakes, Lake Louise',
        lat: 51.1784, lon: -115.5708,
        type: 'nature', hasContent: false, scaleLevel: 'city'
    },
    montreal: {
        name: 'Montréal',
        description: 'The old port, downtown, the Plateau and the mountain',
        lat: 45.50472, lon: -73.55722,
        type: 'cityCluster', hasContent: false, scaleLevel: 'cityCluster'
    },
    ...cityLocations('montreal'),

    // Mexico
    cabo: {
        name: 'Cabo San Lucas', description: 'Coming soon — the arch, marina, and desert coast',
        lat: 22.8905, lon: -109.9167,
        type: 'landmark', hasContent: false, scaleLevel: 'city'
    },
    mexicoCity: {
        name: 'Mexico City', description: 'Coming soon — Zócalo, Chapultepec, and pyramids',
        lat: 19.4326, lon: -99.1332,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },

    // South America
    rioDeJaneiro: {
        name: 'Rio de Janeiro', description: 'Coming soon — Copacabana, Sugarloaf, and Cristo Redentor',
        lat: -22.9068, lon: -43.1729,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },

    // Europe
    paris: {
        name: 'Paris', description: 'Coming soon — Seine, Tour Eiffel, and the boulevards',
        lat: 48.8566, lon: 2.3522,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },
    london: {
        name: 'London', description: 'Coming soon — Thames, Big Ben, and the Tube',
        lat: 51.5074, lon: -0.1278,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },

    // Asia
    tokyo: {
        name: 'Tokyo', description: 'Coming soon — Shibuya, Meiji Jingu, and neon canyons',
        lat: 35.6762, lon: 139.6503,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },
    mumbai: {
        name: 'Mumbai', description: 'Coming soon — Marine Drive, Gateway of India',
        lat: 19.0760, lon: 72.8777,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },
    singapore: {
        name: 'Singapore · IMS (2024)', description: 'The former Institute for Mathematical Sciences and its campus',
        lat: 1.292851966, lon: 103.7796155,
        type: 'campus', hasContent: true, scaleLevel: 'city'
    },

    // === LEGACY (kept so old code paths that reference these names still resolve) ===
    lakeTahoe: {
        name: 'Lake Tahoe', description: 'Coming soon',
        lat: 39.0968, lon: -120.0324,
        type: 'nature', hasContent: false, scaleLevel: 'city'
    },
    losAngeles: {
        name: 'Los Angeles', description: 'Coming soon',
        lat: 34.0522, lon: -118.2437,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },
    sanDiego: {
        name: 'San Diego', description: 'Coming soon',
        lat: 32.7157, lon: -117.1611,
        type: 'city', hasContent: false, scaleLevel: 'city'
    },
    california: {
        name: 'California', description: 'The Golden State',
        lat: 36.7783, lon: -119.4179,
        type: 'state', hasContent: false, scaleLevel: 'state'
    }
};
