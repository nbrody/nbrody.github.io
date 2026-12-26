// Each position is a frontage midpoint in metres in the local map grid.
// The outward normal is local +Z. Keep arrival and interaction in sync.
export function front(a, offset, depth) {
    const c = Math.cos(a.angle), s = Math.sin(a.angle);
    return [a.x + c*offset + s*depth, a.z - s*offset + c*depth];
}

export function arrivals(list, lat, lon, mLat, mLon) {
    return Object.fromEntries(list.map(a => {
        const [x,z] = front(a,a.door,5.8);
        return [a.id, {name:a.name, lat:lat-z/mLat, lon:lon+x/mLon, heading:-a.angle*180/Math.PI,
            description:a.theme+' · Press E near the door to enter the imagined interior', type:'landmark'}];
    }));
}

export function addresses(rows) {
    return rows.map(([id,name,building,x,z,angle,width,door,wall,trim,roof,accent,theme,height,floors,flat]) =>
        ({id,name,building,x,z,angle,width,door,wall,trim,roof,accent,theme,height,floors,flat}));
}

export const eastBay = addresses([
    ['evansHall','Evans Hall · UC Berkeley','r6411209',209.9,-3819,.289,57,0,'#abae9c','#c3c3ad','#77786d','#415553','Mathematics lecture hall',42.5,10,true],
    ['webster','1717 Webster St · Oakland','w552496484',-635.3,3641.7,1.111,46.4,0,'#3a4041','#60646a','#363a40','#9f7142','Webster lobby',67.7,18,true],
    ['secondAve','1442 2nd Ave · Oakland','w474696325',392.85,4509.95,-2.45,10.5,0,'#e5dbbf','#f8f6ed','#444342','#4c574f','Parlor',5.6,2],
    ['dwight','2506 Dwight Way · Berkeley','w819914659',176.6,-2895.2,-3.068,10.83,-2.3,'#697c8c','#f1efe6','#424751','#394457','Southside study',6,2],
    ['hillegass','2545 Hillegass Ave · Berkeley','w185773041',336.65,-2749.95,-1.499,12.5,0,'#e7e3d7','#fffbf0','#655752','#344136','Co-op library',6.7,2]
]);
export const islaVista = addresses([
    ['seville','6519 Seville Rd','w42752766',-516.9,260.7,Math.PI,6.2,0,'#dfcdb5','#fff5db','#9f7359','#79503b','Seville lounge',6.2,2,true],
    ['trigo','6648 Trigo Rd','w43081794',-1071.6,302.1,0,6,0,'#d4c1ab','#326463','#6a635e','#356262','Beach room',6,2,true],
    ['abrego','6672 Abrego Rd','w42859882',-1160.4,-67.4,0,15.6,0,'#eee9d9','#30394d','#646269','#313953','Courtyard lounge',9.2,3,true],
    ['catalinaNorth','Santa Catalina North','w572324769',-1726.9,-497.4,Math.PI,64.3,0,'#d6cbbb','#e7dec9','#b35038','#963e30','Residence hall lobby',34,10,true]
]);
export const santaBarbara = addresses([
    ['gardenSt','1114 Garden St','w623261245',-181.15,-576.2,-.702,17.9,4.5,'#555758','#eeeae1','#76767a','#576869','Garden Street salon',6.4,2,true]
]);
export const carmelValley = addresses([
    ['robinsonCanyon','32000 Robinson Canyon Road','m453',-2350.15,5361.85,-1.4252,7.6,0,'#b9a487','#e8d9c1','#754e3a','#4a604c','Canyon library',4.1,1]
]);
export const lagunaBeach = addresses([
    ['caminoDelMar','420 El Camino del Mar','w1030544391',-977.45,-1370.55,1.9958,10.4,0,'#eadbc5','#fcf3df','#ac583b','#437473','Coastal studio',6.1,2],
    // The mapped terrace contains units 88–103. Use its north end facing Blue Lagoon.
    ['blueLagoon','103 Blue Lagoon','w1000589322',647.55,1239.36,2.129,6.9,0,'#f2ebdb','#d5e0dc','#755b4a','#2b6684','Lagoon lounge',6.4,2,true],
    ['lagunita','23 Lagunita Drive','w1000595981',657.05,1147.05,2.1396,7.2,0,'#d3c0a9','#fff6df','#574d47','#80462e','Ocean reading room',6.6,2,true]
]);
