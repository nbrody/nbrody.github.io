import { decodeLine } from '../../city/data.js';
import { santaMonica as regions } from '../districts.js';
import { beachCity } from '../beaches.js';
import { SantaMonicaPier, pierPoint, pierCoords, WHEEL_GPS } from '../../santaMonica/santaMonicaPier.js';
import { VeniceBeach } from '../../laBasin/veniceBeach.js';
import { SANTA_MONICA_CENTER } from '../../santaMonica/santaMonicaTerrain.js';
import { Batch, materials, Signs } from '../santaCruz/kit.js';
import stops from './destinations.js';

const foot = [SANTA_MONICA_CENTER.lat,SANTA_MONICA_CENTER.lon];

// Keep the authored midway and ramp. CityWorld supplies the surrounding beach,
// buildings, bike path and water. The pier's local axes follow the deck.
function prepare(world,doc) {
    const origin = world.frame.toLocal(...foot);
    function onPier(feature) {
        const {s,t} = pierCoords(feature.p[0]/10-origin.x,feature.p[1]/10-origin.z);
        return s>0 && s<430 && Math.abs(t)<58;
    }
    for (const b of doc.buildings) if(onPier(b)) world.replaced.add(b.i);

    doc.roads = doc.roads.filter(r=>!(r.b && onPier(r)));
    doc.lines = doc.lines.filter(l=>!onPier(l));
}

function buildPier({group,origin,world,field,decks,solids}) {
    const height = (x,z)=>field.at(origin.x+x,origin.z+z);
    const pier = new SantaMonicaPier(group,height);
    pier.approachHeight = height(0,0)+.05;
    pier.makeDeck();
    pier.makeEntrance();
    pier.makeAmusements();
    pier.makeWheel();
    pier.makeShops();
    const point = (s,t) => {
        const p=pierPoint(s,t);
        return [origin.x+p.x,origin.z+p.z];
    };
    for(let s=0;s<100;s+=5)
        decks.strip([...point(s,0),...point(s+5,0)],[pier.deckY(s),pier.deckY(s+5)],28);
    const platform = (a,b,c,d)=>decks.area([...point(a,c),...point(a,d),...point(b,d),...point(b,c)],6);
    platform(100,370,-14,14);
    platform(125,285,14,50);
    platform(100,165,-40,-14);
    const end = point(72,44);
    decks.strip([...point(72,14),...end],[pier.deckY(72),field.at(...end)],14);
    for(const shop of group.children.filter(m=>m.name.startsWith('Pier pavilion'))) {
        const {x,z} = shop.position;
        solids.box(x+origin.x,z+origin.z,14,11,shop.rotation.y,6,12);
    }
    world.addPlace({name:'Pacific Wheel',at:[WHEEL_GPS.lat,WHEEL_GPS.lon],y:6,radius:32,
        description:'Look up at the rotating wheel, then follow the pier to the ocean.'});
    // The city owns the generated meshes. The studios only supply these shops.
    world.pier = pier;
    return {update:dt=>pier.update(dt)};
}

// Use each attraction independently of the old scene's synthetic coastline.
function attraction(name,at,method,heading=36) {
    return {name,at,heading,build({group,world,origin}) {
        const scene = new VeniceBeach(group);
        scene[method]();
        const model = group.children[0];
        model.position.set(0,0,0);
        world.addPlace({...origin,name,description:model.userData.description,radius:24});
    }};
}

export default {
    ...beachCity('santaMonica',regions),
    prepare,
    plant(trees) {
        // Give the taller trees bordering the beach walk fan-palm silhouettes.
        for(let i=0;i<trees.n;i++) {
            const x=trees.x[i], z=trees.z[i];
            if(z < -25 || z > 2990) continue;
            const pathX=z<1260 ? .84*z-215 : .734*z-46;
            if(Math.abs(x-pathX)<55 && trees.h[i]>4.5 && trees.seed[i]%4) {
                trees.sp[i]=7;
                trees.h[i]=Math.max(trees.h[i],8+trees.seed[i]%9);
                trees.r[i]=1.8;
            }
        }
        return trees;
    },
    dispose(world) { world.pier?.dispose(); },
    pierHeight: a=>a.i==='w49649926' ? 4.85 : 1.2,
    landmarks:[
        {name:'Santa Monica Pier',replaces:['w22728853'],at:foot,y:0,build:buildPier},
        {name:'Venice Fishing Pier',at:[33.97751,-118.46953],y:4.85,build:fishingPier},
        {name:'Ocean Front Walk',at:[33.986031,-118.472948],build:vendors},
        attraction('Venice Skatepark',[33.987085,-118.475471],'createSkatepark'),
        attraction('Muscle Beach Venice',[33.985462,-118.472605],'createMuscleBeach'),
        attraction('Venice Public Art Walls',[33.986401,-118.474924],'createGraffitiWalls'),
        attraction('Venice Beach courts',[33.985715,-118.473196],'createBasketballCourt')
    ],
    places:[{name:'The beach path',at:[stops.oceanPark.lat,stops.oceanPark.lon],
        description:'Follow the shoreline north to Santa Monica Pier or south to Venice.'}]
};

// A continuous handrail along each mapped edge, including the round fishing platform.
function fishingPier({world,group,solids}) {
    const ring = world.doc.areas.find(a=>a.i==='w49649926').p;
    const b = new Batch(), y=4.85, metal='#53747b';
    group.position.set(0,0,0);
    const points = decodeLine(ring);
    for(let i=0;i<points.length;i+=2) {
        const j=(i+2)%points.length;
        const x=points[i], z=points[i+1], u=points[j], v=points[j+1];
        if(Math.min(x,u)>2096) continue;
        const count=Math.ceil(Math.hypot(u-x,v-z)/3);
        if(!count) continue;
        for(let k=0;k<count;k++) b.cyl(x+(u-x)*k/count,y,z+(v-z)*k/count,.055,.055,1.1,metal);
        for(const h of [.4,.74,1.1]) b.beam([x,y+h,z],[u,y+h,v],.09,.09,metal);
        solids.segment(x,z,u,v,y,y+1.1);
    }
    group.add(b.mesh((world.scMaterials ||= materials()).matte));
}

function vendors({world,group,origin,field}) {
    const b=new Batch(), signs=new Signs(512);
    const colors=['#c95048','#367c82','#eaa544','#455d9a'];
    const labels=['PRINTS','SURF','SUNGLASSES','POSTERS'];
    const angle=-.632;
    for(let i=0;i<4;i++) {
        const s=11+i*8, x=-.59*s-4.8, z=-.807*s+3.5;
        const y=field.at(origin.x+x,origin.z+z)-origin.y;
        b.at(x,y,z,angle,q=>{
            for(const side of [-1,1]) for(const end of [-1,1])
                q.cyl(side*1.23,-.25,end*1.23,.035,.035,2.78,'#e7e1de');
            q.hip(0,2.5,0,2.8,2.8,.75,colors[i],0,.04);
            q.box(0,2.31,0,2.9,.22,2.9,colors[i]);
            q.box(.83,.02,0,.6,.91,2.35,colors[i]);
            for(let j=0;j<7;j++) q.box(.85,.93,.29*(j-3),.41,.08,.23,colors[(i+j)%4]);
        });
        signs.board(labels[i],x+1.18,y+2.39,z+.86,2.22,.36,angle+Math.PI/2,{bg:colors[i],px:42});
    }
    group.add(b.mesh((world.scMaterials ||= materials()).matte));
    signs.meshes(group);
}
