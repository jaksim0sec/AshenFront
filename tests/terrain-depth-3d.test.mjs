import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDepthMesh,depthInterval} from '../src/fw/terrain-depth-3d.mjs';
const tiles=[{x:0,y:0},{x:1,y:0}];
test('flat ground contributes only two surface quads',()=>{assert.equal(buildDepthMesh({width:2,height:1,floorLevel:[1,1]},tiles).length,60);});
test('recessed terrain generates a lowered cap and an actual connected bank mesh',()=>{const m=buildDepthMesh({width:2,height:1,floorLevel:[1,0]},tiles);assert.equal(m.length,300);assert.ok(m.some((v,i)=>i%5===2&&v===0));assert.ok(m.every(Number.isFinite));});
test('local depth interval follows pan and zoom',()=>{const [center,half]=depthInterval({y:-420,scale:1},840);assert.equal(center,20);assert.equal(half,30);assert.ok(depthInterval({y:-420,scale:.5},840)[1]>half);});
