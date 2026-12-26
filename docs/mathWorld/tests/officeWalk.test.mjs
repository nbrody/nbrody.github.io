import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { openOffice } from '../js/cities/santaCruz/mchenry/preview.js';
import { L4, officeSite, site } from '../js/cities/santaCruz/mchenry/plan.js';

test('4167 opens into a walkable gallery before city data is available', async () => {
    const previous = globalThis.document;
    const ctx = new Proxy({
        measureText: s => ({width:s.length*15}),
        createRadialGradient: () => ({addColorStop(){}})
    }, {get:(o,k)=>o[k] ?? (()=>{})});
    globalThis.document = {createElement:()=>({getContext:()=>ctx})};
    try {
        const game = {scene:new Scene()};
        openOffice(game, {name:'McHenry Library'});
        const office = game.locationContent, floor = site.y + L4 + .02;
        let p = officeSite.at(6.05,5.15);
        const step = (x,z) => { p = office.move(...p,x,z,floor); };
        for(let i=1;i<=12;i++) step(...officeSite.at(6.05,5.15+i*.2));
        assert(officeSite.to(...p)[1] > 7);
        await office.prepareHall();
        assert(office.hallSolids);
        // Turn north, then east along the seminar hall. No city required.
        for(let v=32.2;v>7.5;v-=.2) step(...site.at(6.1,v));
        for(let u=6.1;u<28;u+=.2) step(...site.at(u,7.5));
        const [u,v]=site.to(...p);
        assert(u>27 && Math.abs(v-7.5)<.1);
        assert.equal(game.terrain,undefined);
        assert.equal(game.locationContent,office);
        office.dispose();
    } finally {
        globalThis.document=previous;
    }
});
