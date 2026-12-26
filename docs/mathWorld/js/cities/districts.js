// Local meters increasing east and south. Each row can follow different streets.
// Shared between the browser and the offline tree packer.
function rows(...bands) {
    let north = -Infinity;
    return bands.flatMap(([south, ...columns]) => {
        let west = -Infinity;
        const regions = columns.map(([id, east = Infinity]) => {
            const region = { id, boxes: [[west, north, east, south]] };
            west = east;
            return region;
        });
        north = south;
        return regions;
    });
}

export const felton = rows([630, ['town']], [Infinity, ['redwoods']]);
export const islaVista = rows([Infinity, ['islaVista', -455], ['campus']]);
export const montreal = rows(
    [-610, ['mountain', -1740], ['plateau', 180], ['east']],
    [Infinity, ['westmount', -1820], ['downtown', -480], ['oldPort']]
);
export const santaBarbara = rows(
    [-1120, ['mission', -360], ['riviera']],
    [680, ['westside', -1510], ['downtown', 950], ['eastside']],
    [Infinity, ['waterfront']]
);
export const goleta = rows([Infinity, ['west', -3000], ['airport', -780], ['oldTown', 1060], ['east']]);
export const montecito = rows(
    [370, ['foothills', -680], ['upperVillage']],
    [Infinity, ['lowerVillage', -620], ['miramar']]
);
export const hopeRanch = rows(
    [-150, ['valley', 1000], ['upperState']],
    [Infinity, ['goletaBeach', -1350], ['hopeRanch', 1350], ['mesa']]
);

// The denser Berkeley and downtown Oakland bands use narrower central sections.
export const eastBay = rows(
    [-4500, ['northBerkeley', -790], ['northHills']],
    [-2270, ['westBerkeley', -910], ['cal', 1250], ['claremont']],
    [180, ['southBerkeley', -560], ['rockridge']],
    [2570, ['emeryville', -860], ['temescal', 1040], ['piedmont']],
    [Infinity, ['westOakland', -1900], ['uptown', 110], ['lakeshore', 1880], ['eastOakland']]
);

// Along the shore, keep a whole beach and its promenade in the same region.
export const santaMonica = rows(
    [-1700, ['palisades', -520], ['northeast']],
    [50, ['pier', 470], ['midCity']],
    [1650, ['oceanPark', 1720], ['sunsetPark']],
    [Infinity, ['venice', 2350], ['canals']]
);
export const lagunaBeach = rows(
    [-1950, ['northLaguna']],
    [-850, ['mainBeach', -800], ['canyon']],
    [800, ['woodsCove']],
    [2600, ['treasureIsland']],
    [Infinity, ['southLaguna']]
);

// Central Coast sections stream their woodland and landmarks independently.
export const carmel = rows(
    [-1500, ['village', 0], ['hatton']],
    [900, ['mission', 500], ['river']],
    [Infinity, ['lobos']]
);
export const carmelValley = rows(
    [600, ['lowerValley', 0], ['garland']],
    [Infinity, ['ranches', 1750], ['village']]
);
export const santaLucia = rows([-1800, ['hacienda']], [Infinity, ['foothills', 0], ['ridge']]);
export const bixby = rows([1400, ['garrapata']], [Infinity, ['rockyCreek']]);
export const pointSur = rows([1200, ['lightstation']], [Infinity, ['molera']]);
export const bigSur = rows([2300, ['ridge']], [Infinity, ['pfeifferBeach', -1000], ['redwoods']]);
export const mcWay = rows([-1200, ['nepenthe']], [Infinity, ['falls']]);
