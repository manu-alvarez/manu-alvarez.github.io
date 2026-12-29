import test from 'node:test';
import assert from 'node:assert/strict';
import {planPallets} from '../release-v3/cbm-planner.mjs';
const base={length:12.032,width:2.352,height:2.698,palletLength:1.2,palletWidth:.8,loadedHeight:1.6,doorWidth:2.34,doorHeight:2.585,cbm:76.3,payload:28600};
function noOverlap(p){
 assert.equal(p.rectangles.length,p.floorCount);
 for(const a of p.rectangles){assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=p.L&&a.y+a.h<=p.W);assert.ok((a.w===p.A&&a.h===p.B)||(a.w===p.B&&a.h===p.A));}
 for(let i=0;i<p.rectangles.length;i++)for(let j=i+1;j<p.rectangles.length;j++){const a=p.rectangles[i],b=p.rectangles[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,`overlap at ${i},${j}`)}
}
test('40HC Europallet: physically valid mixed strips 25, not 29; theoretical volume distinct',()=>{let p=planPallets(base);assert.equal(p.floorCount,25);assert.equal(p.volumeOnly,49);assert.equal(p.loadedCount,25);assert.equal(p.weightLimit,null);assert.ok(p.rectangles.some(r=>r.rotated)&&p.rectangles.some(r=>!r.rotated));noOverlap(p)});
test('20DC Europallet: 11 in mixed strips, no overlap',()=>{let p=planPallets({...base,length:5.898,height:2.393,doorHeight:2.28,cbm:33.1,payload:28230});assert.equal(p.floorCount,11);noOverlap(p)});
test('payload caps loaded pallets; floor layout stays independent',()=>{let p=planPallets({...base,grossWeight:2000});assert.equal(p.floorCount,25);assert.equal(p.loadedCount,14);assert.equal(p.loadedWeight,28000);assert.equal(p.weightLimit,14);noOverlap(p)});
test('too tall through door even if within container, and too tall interior',()=>{for(const z of [2.6,3]){let p=planPallets({...base,loadedHeight:z});assert.equal(p.floorCount,0);assert.equal(p.loadedCount,0);assert.equal(p.heightFits,false);assert.equal(p.rectangles.length,0);assert.match(p.blocked,/altura/);}});
test('door too narrow both rotations; one allowed rotation only',()=>{const p=planPallets({...base,doorWidth:.7});assert.equal(p.floorCount,0);assert.equal(p.doorFits,false);const q=planPallets({...base,doorWidth:.9});assert.ok(q.floorCount>0);assert.ok(q.rectangles.every(r=>r.h<=900));noOverlap(q)});
test('invalid, non-positive, nonnumeric or overspecified precision rejected',()=>{for(const update of [{loadedHeight:0},{palletLength:''},{palletWidth:-1},{doorHeight:Infinity},{grossWeight:0},{payload:NaN},{palletLength:.1001},{palletWidth:1000}])assert.throws(()=>planPallets({...base,...update}));});
test('no floor space and no weight capacity explicitly zero',()=>{assert.equal(planPallets({...base,palletLength:13,palletWidth:2.5}).floorCount,0);assert.equal(planPallets({...base,grossWeight:30000}).loadedCount,0)});
test('several rectangular sizes physically fit with no overlap and never exceed floor area',()=>{for(const [a,b] of [[.5,.5],[1.1,.9],[1.3,1],[2,1.15],[.8,1.2],[1.2,1.2],[2.5,.2]]){let p=planPallets({...base,palletLength:a,palletWidth:b});noOverlap(p);assert.ok(p.floorAreaUse<=1);}});
