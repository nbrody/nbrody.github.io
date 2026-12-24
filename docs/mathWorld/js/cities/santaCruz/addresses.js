import { front, addresses as defineAddresses, arrivals } from '../addresses.js';
export { front };
// Facade centers on the mapped footprints, in city meters. Angle rotates local
// +Z out toward the street. The Atlas and the E prompt share the same door.
export const addresses = defineAddresses([
    // id, label, footprint, x, z, rotation, frontage, door offset, siding, trim, roof, door, interior theme
    ['prospectCt','129 Prospect Ct','w603922030',3243.6,-2026.6,0,18.7,1,'#625449','#cab998','#47413f','#a45e3c','Ridge studio'],
    ['thirtieth','1751 30th Ave','m907629',5133,-101,1.459,11.5,.65,'#aeafb0','#f2f0eb','#636468','#536f77','Print room'],
    ['clay','150 Clay St','w591106634',1051.4,192.7,-1.255,4.9,1.05,'#d5d6ca','#fffaf0','#908575','#974a37','Reading room'],
    ['firstAve','217 First Ave','w733909555',2093.7,951.6,1.596,6.9,2.35,'#8b9896','#ece8db','#566064','#3a514b','Surf studio'],
    ['phelan','120 Phelan Ct','w1008755409',150.35,2093.55,1.45,13,0,'#e3bb76','#90573c','#985331','#5d3926','Sun room'],
    ['prospectHeights','751 Prospect Heights','w604029501',3191.1,-2015.2,-.012,14.4,-1.5,'#c6b795','#f0ead8','#96775c','#815141','Garden room'],
    ['poplar','230 Poplar Ave','w881736039',2012.4,-926.1,-1.457,7,2.3,'#eae6dc','#53665f','#96785c','#465f59','Book nook'],
    ['almar','727 Almar Ave','m900486',-1130.75,1639.95,1.463,11.8,2.5,'#834239','#f1e5c9','#6f5851','#49695b','Craft room'],
    ['coral','375 Coral St','w38097406',-202.9,-782.5,-1.779,21,8.2,'#bec5b9','#355844','#c6c9c8','#295746','Workshop']
]);
export const stops = arrivals(addresses,36.9741,-122.0308,110977.1644,89041.9395);
export const circle = [-661.3,1619.05];
stops.errettCircle = {
    name: 'Errett Circle · proposed homes', type: 'landmark',
    lat: 36.9741-(circle[1]+46)/110977.1644, lon: -122.0308+circle[0]/89041.9395, heading: 0,
    description: 'A visualization of the approved Alternative 2 layout at 111 Errett Circle'
};
