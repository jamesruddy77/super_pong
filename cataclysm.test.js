'use strict';
const assert=require('node:assert/strict');
function context(){
  const calls=[];
  const c={calls};
  for(const name of ['beginPath','closePath','moveTo','lineTo','fill','stroke','ellipse','fillRect',
    'save','restore','translate','scale','rotate','drawImage','roundRect','rect','clip','bezierCurveTo','quadraticCurveTo'])
    c[name]=(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),name);};
  c.fillText=(...args)=>calls.push(args[0]);
  const gradient=()=>({addColorStop:(p)=>assert.ok(p>=0&&p<=1)});
  c.createLinearGradient=gradient;c.createRadialGradient=gradient;
  return c;
}
global.document={createElement:()=>({getContext:()=>context()})};
require('./cataclysm.js');
for(const reduced of [false,true]){
  for(const t of [0,1.1,2.8,4.15,4.2,5,6.5,7]){
    const c=context();ArenaCataclysm.draw(c,{t,duration:7,player:true},{reduced});
    assert.ok(c.calls.includes('CELESTIAL EVENT / 01'));
    if(t===7)assert.ok(c.calls.includes('PLAYER VICTORY'));
  }
}
console.log('Cataclysm cinematic tests passed');
