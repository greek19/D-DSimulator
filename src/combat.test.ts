import test from 'node:test';
import assert from 'node:assert/strict';
import {startCombat,attackCombat,enemyAttack} from './combat.ts';
import {defaultSheet} from './lobby.ts';
const sheets=[{...defaultSheet('A'),characterName:'Ada',ready:true}];
test('combat derives HP and initiative from sheet',()=>{const c=startCombat(sheets,1,()=>0.5);assert.equal(c.fighters[0].id,'p0');assert.equal(c.fighters[0].hp,11);assert.equal(c.fighters[0].ac,12);assert.throws(()=>startCombat(sheets,0));});
test('critical hit, victory, wrong target and turn',()=>{const c=startCombat(sheets,1,()=>0.5);assert.throws(()=>attackCombat(c,'e0','p0'));assert.throws(()=>attackCombat(c,'p0','p0'));const n=attackCombat(c,'p0','e0',()=>0.99);assert.equal(n.status,'victory');assert.equal(n.fighters.find(f=>f.id==='e0')?.hp,0);assert.throws(()=>attackCombat(n,'p0','e0'));});
test('natural one misses and enemy advances round',()=>{const c=startCombat(sheets,1,()=>0.5);const n=attackCombat(c,'p0','e0',()=>0);assert.equal(n.fighters.find(f=>f.id==='e0')?.hp,7);const e=enemyAttack(n,()=>0);assert.equal(e.round,2);assert.equal(e.fighters[e.index].id,'p0');});
