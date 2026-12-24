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
