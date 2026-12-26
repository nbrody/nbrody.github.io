import { lagunaBeach as regions } from '../districts.js';
import { beachCity } from '../beaches.js';
import { Batch, materials } from '../santaCruz/kit.js';
import { MainBeach, TOWER_GPS } from '../../laguna/mainBeach.js';
import { lagunaBeach } from '../addresses.js';
import { addressModels, clearPaths } from '../santaCruz/landmarks/addresses.js';
import stops from './destinations.js';

const mainTower = {
    name:'Main Beach Lifeguard Tower', replaces:['w1537876215'], at:[TOWER_GPS.lat,TOWER_GPS.lon],
    description:'The white octagonal tower beside the Main Beach boardwalk.',
    build({group,origin,world,solids}) {
        const beach = new MainBeach(group);
        beach.createTower();
        group.children[0].position.set(0,0,0);
        solids.cylinder(origin.x,origin.z,3,origin.y-1,origin.y+4);
        world.mainBeach=beach;
    }
};

const iron='#423f38', sand='#b99d7a';
function tower(b,{origin,field,solids}) {
    // The cylindrical stair enclosure rises from an irregular sandstone base.
    b.cyl(0,-5,0,2.35,1.8,20.3,sand,32);
    for(let i=0;i<41;i++) {
        const y=i*.37, r=2.24-y*.027;
        for(let j=0;j<16;j++) {
            const t=(j+.5*(i%2))*Math.PI/8;
            b.at(0,0,0,t,q=>q.box(0,y,r-.08,r*.385,.349,.15,
                ['#aa9174','#bca383','#b29b7d','#c3ae93','#ad957f'][(i*7+j*11+i*j)%5]));
        }
    }
    b.cyl(0,15.2,0,1.95,2.02,.35,'#8b7966',24);
    b.cyl(0,15.55,0,2.13,.08,2.7,'#655747',24);
    b.cyl(0,18.16,0,.08,.035,.55,iron);
    for(let i=0;i<8;i++) b.at(0,0,0,i*1.6-.8,q=>q.box(0,2.8+i*1.54,2.23-i*.045,.24,.8,.18,iron));
    const sill=field.at(origin.x-1.9,origin.z+1.42)-origin.y;
    b.at(0,sill,0,-.95,q=>{
        for(let i=0;i<3;i++) q.box(0,-.18-i*.18,2.52+i*.33,1.57,.2,.39,'#a98f72');
        q.box(0,-.1,2.24,1.38,2.2,.18,iron);
        for(let i=0;i<10;i++) q.box(-.6+i*.13,0,2.35,.103,2.12,.08,'#755944');
        for(const y of [.35,1.73]) q.box(0,y,2.4,1.31,.095,.09,iron);
    });
    for(let i=0;i<16;i++) {
        const x=-7+3*Math.sin(i*1.2),z=-7+i*1.18;
        const y=field.at(origin.x+x,origin.z+z)-origin.y;
        b.sphere(x,y-.26,z,1.18+.37*Math.sin(i),i%2?'#97826d':'#a58d74',7,.88);
    }
    solids.cylinder(origin.x,origin.z,2.22,origin.y-5,origin.y+15);
}

function gazebo(b,{origin,solids}) {
    const white='#f6f1e1', roof='#718886';
    b.cyl(0,-1.7,0,3.64,3.64,1.78,'#c8b89b',8);
    for(let i=0;i<8;i++) {
        const t=i*Math.PI/4,x=3.16*Math.cos(t),z=3.16*Math.sin(t);
        b.cyl(x,.08,z,.13,.12,2.98,white);
        b.cyl(x,.08,z,.19,.18,.55,white);
        solids.cylinder(origin.x+x,origin.z+z,.15,origin.y,origin.y+3);
        b.beam([x,2.54,z],[0,4.35,0],.15,.16,white);
    }
    b.cyl(0,2.97,0,3.76,3.76,.2,white,8);
    b.cyl(0,3.17,0,3.82,.1,1.48,roof,8);
    b.cyl(0,4.6,0,.12,.07,.38,white);
}

// Mapped upper and lower landings of OSM way 982319324. Use short treads
// following the actual bluff so the stairs meet both paths without a jump.
function stairway(b,{world,field,origin,decks}) {
    const bottom=world.frame.toLocal(33.4979142,-117.7409026);
    const dx=bottom.x-origin.x, dz=bottom.z-origin.z;
    const n=220, depth=Math.hypot(dx,dz)/n, angle=Math.atan2(dx,dz);
    const rail=[[],[]];
    for(let i=0;i<n;i++) {
        const t=i/n, x=origin.x+t*dx, z=origin.z+t*dz;
        const y=field.at(x,z)+.12;
        b.box(dx*(i+.5)/n,y-origin.y-.58,dz*(i+.5)/n,2.22,.58,depth+.01,'#b4aa96',angle);
        decks.strip([x,z,x+dx/n,z+dz/n],[y,y],2.22);
        if(i%6===0 || i===n-1) {
            for(const k of [0,1]) {
                const side=(k?1:-1)*1.04;
                const px=t*dx+side*Math.cos(angle),pz=t*dz-side*Math.sin(angle);
                b.cyl(px,y-origin.y-.36,pz,.045,.045,1.36,iron);
                rail[k].push([px,y-origin.y+1,pz]);
            }
        }
    }
    for(const points of rail) b.tube(points,.054,iron,8);
}

function model(name,at,description,draw,replaces=[]) {
    return {name,at,description,replaces,build(kit) {
        const b = new Batch();
        draw(b,kit);
        const palette = kit.world.scMaterials ||= materials();
        kit.group.add(b.mesh(palette.matte));
    }};
}

export default {
    ...beachCity('lagunaBeach',regions),
    plant(trees) {
        let n=0;
        const keys=['x','z','r','h','sp','seed'];
        for(let i=0;i<trees.n;i++) {
            if((trees.x[i]-316.6)**2+(trees.z[i]-816)**2<9**2) continue;
            if(n!==i) for(const key of keys) trees[key][n]=trees[key][i];
            n++;
        }
        for(const key of keys) trees[key]=trees[key].subarray(0,n);
        trees.n=n;
        return clearPaths(trees,lagunaBeach);
    },
    landmarks:[
        ...addressModels(lagunaBeach,regions),
        mainTower,
        model('Thousand Steps',[33.4982559,-117.740266],'Take the stairs down the bluff to the sand.',stairway),
        model('Heisler Park gazebo',[33.542884,-117.789015],'A shaded lookout above the coves.',gazebo,['w445393556']),
        // Anchor the door to the rock shelf, below the steep grid sample at the tower centre.
        {...model('La Tour',[33.520644,-117.764592],'The stone tower at Victoria Beach enclosed a staircase from the bluff.',tower,['w1075232345']),y:2.45},
        model('Crescent Bay Point Park',[33.546884,-117.803962],'Look southeast across Crescent Bay from the bluff.',overlook)
    ],
    places:['northLaguna','southLaguna','treasureIsland'].map(id=>({...stops[id],radius:20})),
    dispose(world) { world.mainBeach?.dispose(); }
};

function overlook(b,{field,origin}) {
    const ground=(x,z)=>field.at(origin.x+x,origin.z+z)-origin.y;
    for(let i=0;i<22;i++) {
        const x=9+7*Math.cos(i*.28),z=6+3*Math.sin(i*.28);
        const y=ground(x,z);
        b.sphere(x,y+.19,z,.66,i%2?'#7c914d':'#637d5a',8,.8);
        for(let j=0;j<4;j++) b.sphere(x+.3*Math.cos(j*2),y+.67,z+.29*Math.sin(j*2),.11,j%2?'#ed8f46':'#f5ce70',6);
    }
    for(const [x,z] of [[-4,9],[3,4],[13,-1]]) {
        const y=ground(x,z);
        b.cyl(x,y-.4,z,.24,.15,8.5,'#856849');
        for(let j=0;j<15;j++) b.at(x,y+8,z,j*2.4,q=>{
            const h=1-j*.11;
            q.face([[0,0,0],[-.46,h+.3,1.4],[0,h-.5,2.6],[.46,h+.3,1.4]],j%2?'#567342':'#708445');
        });
    }
}
