// City meters, east and south. Half-open rectangles cover the map without seams.
// Keep this manifest free of WebGL dependencies: the offline packer uses it too.
export const regions = [
    { id: 'campus', boxes: [[-Infinity, -Infinity, -1050, 700]] },
    { id: 'westCliff', boxes: [[-Infinity, 700, -450, Infinity], [-450, 1990, 850, Infinity]] },
    { id: 'downtown', boxes: [[-1050, -Infinity, 1250, 700]] },
    { id: 'boardwalk', boxes: [[-450, 700, 1750, 1990], [850, 1990, 1750, Infinity]] },
    { id: 'midtownHarbor', boxes: [[1250, -Infinity, 3500, 700], [1750, 700, 3500, Infinity]] },
    { id: 'liveOak', boxes: [[3500, -Infinity, 5850, Infinity]] },
    { id: 'capitola', boxes: [[5850, -Infinity, Infinity, Infinity]] }
];
