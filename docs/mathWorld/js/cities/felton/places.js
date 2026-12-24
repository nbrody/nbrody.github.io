/** Places with something to read in Felton, checked against the references in SOURCES.md. Coordinates are city meters. */
import { site as hall, sound } from './landmarks/musicHall.js';
import { site as bridge } from './landmarks/coveredBridge.js';

const place = (name, [x, z], radius, description, more = {}) => ({ name, x, z, radius, description, ...more });

export const places = [
    place('Felton Music Hall', hall.at(6.9, -5), 9, 'In the 1940s this building held a dining and dancing spot called Costella\'s Chalet. Later it was Don Quixote\'s International Music Hall. It reopened as Felton Music Hall in July 2019. Walk in under the marquee: the band is at the far end.'),
    place('Under the arches', hall.at(6.9, 14.5), 5, 'Curved wooden trusses carry the board ceiling, so no post stands between you and the stage. The players here are invented, not portraits, and the tune is an original one computed for this room.'),
    place('the band', hall.at(9.8, 2.4), 2, '', { verb: 'Turn the sound on or off:', onInteract: () => sound.toggle() }),
    place('Three, three, two', hall.at(3.6, 21), 2.6, 'Listen to the banjo. In each half measure it plays eight even notes, but its thumb does not mark them in twos or fours. It groups them as 3 + 3 + 2, so the accents fall on notes 1, 4 and 7 while the bass keeps a steady beat below. Three accents spread as evenly as possible over eight notes always give this pattern, up to where you start. Euclid\'s algorithm for the greatest common divisor of 8 and 3 finds it.', { type: 'math', verb: 'Study' }),
    place('Felton Covered Bridge', bridge.at(0, -6), 8, 'Built of redwood in 1892 and 1893, this bridge carried the road into Felton until a concrete bridge replaced it in 1938. It is believed to be the tallest covered bridge in the country. It became a state landmark in 1957, and today it is for people on foot.'),
    place('Inside the bridge', bridge.at(0, 25), 5, 'Look at the timbers behind the boards: every panel is crossed by diagonals. A rectangle of four beams can lean over into a parallelogram without any beam changing its length. A triangle cannot, because its three side lengths fix its angles. The diagonals turn the wall into triangles.', { type: 'math', verb: 'Study' }),
    place('San Lorenzo River', bridge.at(-12, 26), 14, 'The river gathers the creeks of these mountains and runs down past Henry Cowell Redwoods to the beach at Santa Cruz.'),
    place('Roaring Camp', [905, 1130], 45, 'Steam trains have left from here since April 1963, climbing through the redwoods to the top of Bear Mountain on narrow-gauge track. A second line, on standard gauge, follows the river down to the Santa Cruz Beach Boardwalk.'),
    place('Henry Cowell Redwoods', [849, 1345], 30, 'The old-growth grove begins just past the nature center. Coast redwoods are the tallest trees on Earth, and they grow only in a narrow belt of fog along this coast.')
];
