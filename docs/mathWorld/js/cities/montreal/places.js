/** Information points without a model of their own. Landmarks in ./landmarks carry their own text. */
import { gps } from './landmarks/model.js';

const place = (name, x, z, radius, description, type = 'landmark') => ({ name, at: gps(x, z), radius, type, description });
export default [
    place('Escaliers du Plateau', -968, -1219, 16, 'Most apartments on these streets were built as stacks of two or three homes, each with its own front door. Putting the stairs outside left more room inside. The city banned new curving outdoor stairs in the 1940s and allowed them again decades later.'),
    place('Pont Jacques-Cartier', 560, -1560, 60, 'The bridge opened in May 1930 as the Harbour Bridge and took its present name in 1934, four hundred years after Jacques Cartier’s first voyage up the Saint Lawrence. Drivers paid a toll until 1962.'),
    place('Farine Five Roses', 470, 1385, 60, 'The red neon sign went up in 1948 on the Ogilvie flour mill, with letters about 15 feet tall. It first read Farine Ogilvie Flour; the last word came down in the late 1970s under Québec’s language law.'),
    place('Centre Bell', -845, 965, 40, 'The home of the Montréal Canadiens since March 1996, when the team moved from the Forum on Sainte-Catherine Street. It holds more than 21,000 people for a hockey game.'),
    place('Forum de Montréal', -2143, 1580, 45, 'The Canadiens played here from the 1920s until 1996 and won most of their Stanley Cups in those years. The building has since been turned into shops and a cinema.'),
    place('Place des Arts', -700, -370, 45, 'The largest hall here, Salle Wilfrid-Pelletier, opened in 1963. The square around it fills up each summer for the Montréal International Jazz Festival.'),
    place('Gare Centrale', -794, 505, 40, 'Central Station opened in 1943 above the tracks that run through a tunnel under Mount Royal. Long reliefs along the ceiling of its hall show Canadian life and carry the words of the national anthem.')
];
