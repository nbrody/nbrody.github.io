import * as THREE from 'three';
import { CoralWarehouse } from './coralWarehouse.js';
import { InteriorBase } from './interiorBase.js';

// Original rooms for exploration. The exterior address supplies the palette,
// not a real floor plan. Keep the centre aisle open all the way to the exit.
export function roomFor(a) {
    if (a.id === 'coral') return CoralWarehouse;
    return class extends InteriorBase {
        constructor(group) {
            super(group);
            this.name = a.theme + ' · ' + a.name;
            this.spawnZ = 3;
        }

        async generate() {
            const lecture = a.id === 'evansHall';
            const lobby = ['webster', 'catalinaNorth'].includes(a.id);
            const studio = ['almar','prospectCt','thirtieth'].includes(a.id);
            const W = lecture || lobby || studio ? 14 : 10, D = 11, H = 4.6;
            const mat = color => new THREE.MeshStandardMaterial({ color });
            const oak = mat('#996848'), cream = mat('#efe6d4'), dark = mat('#332e2a');
            const fabric = mat(a.accent), cover = mat(a.wall), gold = mat('#d9a659');
            const cube = new THREE.BoxGeometry();
            const box = (x,y,z,w,h,d,m) => {
                const mesh = new THREE.Mesh(cube,m);
                mesh.position.set(x,y,z);
                mesh.scale.set(w,h,d);
                this.group.add(mesh);
                return mesh;
            };
            this.group.add(this._buildFloor(W,D,lobby ? cover : oak),
                this._buildCeiling(W,D,H,cream),
                ...['N','E','W'].map(side => this._buildWall(side,W,D,H,cream)),
                this._buildWallWithDoorway('S',W,D,H,cream,2.2,3.2),
                this._buildExitPortal({name:'Exit to '+a.name,signText:'EXIT',z:D/2-.25,rotY:Math.PI}));
            this._addRoomLighting({height:H,points:[{x:-2,z:-2},{x:2,z:2}],pointIntensity:35});
            const light = new THREE.MeshBasicMaterial({color:'#fff3d6'});
            for (const s of [-1,1]) {
                box(s*W/2,1,-.1,.26,2,8,cover);
                box(s*(W/2-.16),2,-.1,.13,.11,8,oak);
                box(s*2,H-.12,0,.6,.1,6,light);
                for(const z of [-2.6,0,2.6]) {
                    box(s*(W/2-.21),2.7,z,.15,2.28,1.95,dark);
                    box(s*(W/2-.3),2.7,z,.05,2.12,1.8,new THREE.MeshBasicMaterial({color:'#bfdeea'}));
                    box(s*(W/2-.34),2.7,z,.06,.09,1.8,cream);
                }
            }
            box(0,.012,0,5,.022,6,fabric);
            for(const s of [-1,1]) box(0,.028,s*2.77,5,.01,.085,gold);
            for (const s of [-1,1]) {
                const x = s*(W/2-1.45);
                box(x,1.54,-5,2,3,.52,dark);
                for(let j=0;j<5;j++) {
                    box(x,.18+j*.55,-4.96,2,.075,.61,oak);
                    for(let i=0;i<10;i++) {
                        const h=.26+.04*((i*7+j+a.name.length)%5);
                        box(x-.81+i*.18,.22+j*.55+h/2,-4.86,.15,h,.33,[cream,fabric,cover,gold][(i+j)%4]);
                    }
                }
                if (lecture || studio) {
                    for (const z of lecture ? [-1,1,3] : [0]) {
                        box(s*3,.85,z,3.6,.12,1,oak);
                        for (const dx of [-1.5,1.5]) box(s*3+dx,.4,z,.14,.8,.88,dark);
                        for(const dx of [-.8,.8]) box(s*3+dx,.26,z+.85,.65,.52,.55,fabric);
                    }
                } else {
                    box(s*3,.32,0,1.16,.62,3.5,cover);
                    box(s*3.5,.81,0,.27,.85,3.5,fabric);
                    for(const z of [-1.6,1.6]) box(s*3,.62,z,1,.5,.3,fabric);
                }
            }
            if(lobby) box(0,.58,-3.8,6,1.16,1.2,dark);
            // Parametric curves drawn in chalk on a framed board.
            const board = new THREE.Group();
            board.position.set(0,2.5,-5.14);
            this.group.add(board);
            box(0,2.5,-5.27,4.66,2.46,.16,oak);
            box(0,2.5,-5.17,4.5,2.3,.04,mat('#183c39'));
            const n = [...a.id].reduce((v,c)=>v+c.charCodeAt(0),0);
            const points = Array.from({length:721},(_,i)=>{
                const t=i*Math.PI/360;
                return new THREE.Vector3(1.9*Math.sin((2+n%4)*t+.5),.9*Math.sin((5+n%5)*t),0);
            });
            board.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
                new THREE.LineBasicMaterial({color:'#ffe5a6'})));
        }
    };
}
