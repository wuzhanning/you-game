'use strict';
const $=id=>document.getElementById(id);
const canvas=$('game'),ctx=canvas.getContext('2d');
let classicActive=false,classicUI;
let mode='planet',shakes=3,mergeCount=0,shakeTicks=0;
try{const savedMode=localStorage.getItem('game-mode');if(isDropMode(savedMode))mode=savedMode;}catch(error){}
function kind(l){
  if(isGlyphMode(mode)&&!glyphShapes.has(mode+':'+l)){
    const mask=document.createElement('canvas');mask.width=mask.height=32;
    const c=mask.getContext('2d',{willReadFrequently:true});paintGlyph(c,l,16,16,16,mode,'#fff');
    setGlyphShape(l,mode,c.getImageData(0,0,32,32).data);
  }
  return bodySpec(l,mode);
}
function paintGlyph(c,l,x,y,r,selectedMode,color){
  const label=bodySpec(l,selectedMode).name;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.font='900 '+Math.min(r*1.85,r*1.8/label.length)+'px sans-serif';c.fillText(label,x,y+r*.06);
}
let bombGiftClaimed=false,shakeGiftClaimed=false,bombRefill20261105=false;
let bombs=0,bombMode=false,bombTarget=0,pendingDrop=null;
let balls=[],score=0,best=0,level=0,nextLevel=0,aim=240,paused=false,ended=false,cooldown=0,overTicks=0,sound=true,audioContext,particles=[],discovered=new Set([0]);
try{const n=Number(localStorage.getItem(mode+'-best'));best=Number.isSafeInteger(n)&&n>=0?n:0;sound=localStorage.getItem('planet-sound')!=='off';}catch(error){}
$('best').textContent=best;
function circle(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
// Fruit sprites are cached by drawPlanet, including their stems and patterns.
function paintFruit(c,l,r){
  const p=FRUITS[l];
  circle(c,0,0,r,p.shade);circle(c,0,-r*.03,r*.93,p.color);
  c.save();c.beginPath();c.arc(0,0,r*.93,0,Math.PI*2);c.clip();
  if(l===0){
    c.fillStyle=p.shade;c.beginPath();
    for(let i=0;i<10;i++){const a=i*Math.PI/5,rr=r*(i%2?.17:.35);c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr-r*.34);}c.closePath();c.fill();
  }else if(l===1){
    circle(c,-r*.32,r*.15,r*.46,'#d92e50');circle(c,r*.3,r*.2,r*.48,'#ff8591');
    c.strokeStyle='#52783d';c.lineWidth=r*.08;c.beginPath();c.moveTo(-r*.32,0);c.quadraticCurveTo(-r*.25,-r*.8,r*.23,-r*.8);c.quadraticCurveTo(r*.5,-r*.4,r*.3,0);c.stroke();
  }else if(l===2){
    for(let i=0;i<15;i++){const y=-r*.45+Math.floor(i/5)*r*.42,x=(i%5-2)*r*.3;circle(c,x,y,r*.045,'#fff0a6');}
  }else if(l===3){
    circle(c,0,0,r*.7,'#b6e563');circle(c,0,0,r*.23,'#f9efbd');
    for(let i=0;i<12;i++){const a=i*Math.PI/6;circle(c,Math.cos(a)*r*.46,Math.sin(a)*r*.46,r*.04,'#43382f');}
  }else if(l===5){
    c.strokeStyle='#fff3b5';c.lineWidth=r*.27;c.lineCap='round';c.beginPath();c.arc(-r*.21,-r*.27,r*.85,-.1,1.85);c.stroke();
    c.strokeStyle='#bd812a';c.lineWidth=r*.08;c.beginPath();c.arc(-r*.21,-r*.27,r*.7,.05,1.75);c.stroke();
  }else if(l===6||l===7){
    c.strokeStyle=l===6?'#fff0c3':'#bc8b29';c.lineWidth=r*.035;
    for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(-r,i*r*.42-r);c.lineTo(r,i*r*.42+r);c.moveTo(-r,i*r*.42+r);c.lineTo(r,i*r*.42-r);c.stroke();}
  }else if(l===8){
    c.strokeStyle='#32864c';c.lineWidth=r*.12;
    for(let i=-2;i<=2;i++){c.beginPath();c.ellipse(i*r*.39,0,r*.17,r*1.1,0,0,Math.PI*2);c.stroke();}
  }
  circle(c,-r*.4,-r*.48,r*.12,'#ffffff65');c.restore();
  if([2,4,6,7,8].includes(l)){
    c.strokeStyle='#775437';c.lineWidth=r*.07;c.beginPath();c.moveTo(0,-r*.76);c.lineTo(r*.06,-r*.98);c.stroke();
    c.fillStyle='#438b47';c.beginPath();c.ellipse(r*.2,-r*.8,r*.27,r*.1,-.5,0,Math.PI*2);c.fill();
  }
}
// Draw inside the circular collision boundary; cached alongside the other sprites.
function paintOcean(c,l,r){
  const p=OCEAN[l];circle(c,0,0,r,p.color);
  c.save();c.scale(r,r);c.fillStyle=p.shade;c.strokeStyle=p.shade;c.lineWidth=.07;c.lineCap='round';
  const oval=(x,y,rx,ry,color=p.shade)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
  const line=(x,y,xx,yy)=>{c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();};
  const triangle=(x,y,xx,yy,xxx,yyy)=>{c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.lineTo(xxx,yyy);c.closePath();c.fill();};
  if(l===0){
    c.lineWidth=.24;c.beginPath();c.arc(-.03,-.08,.42,-.5,Math.PI*1.35);c.stroke();
    c.lineWidth=.045;line(.34,-.28,.65,-.62);line(.34,-.28,.76,-.32);
    triangle(-.42,.25,-.73,.18,-.6,.55);
    for(let i=0;i<4;i++)line(-.3+i*.17,.2,-.37+i*.17,.5);
    oval(.3,-.3,.05,.05,'#393d50');
  }else if(l===1){
    c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?.32:.82;c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}c.closePath();c.fill();
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5-Math.PI/2;oval(Math.cos(a)*.46,Math.sin(a)*.46,.06,.06,'#ffe5ad');}
  }else if(l===2){
    for(let side of [-1,1]){for(let j=0;j<3;j++)line(side*.3,j*.18,side*.72,j*.24-.12);oval(side*.59,-.32,.2,.21);}
    oval(0,.1,.46,.32);oval(-.19,-.25,.06,.12);oval(.19,-.25,.06,.12);
  }else if(l===3){
    oval(.57,-.13,.22,.18);for(let x of [-.35,.35])for(let y of [-.43,.43])oval(x,y,.18,.15);
    oval(0,0,.48,.54);oval(0,0,.31,.36,'#9bc779');
    c.lineWidth=.035;line(-.25,-.2,.25,.2);line(.25,-.2,-.25,.2);
  }else if(l===4){
    triangle(-.3,0,-.78,-.45,-.78,.45);oval(.12,0,.54,.36);triangle(0,-.25,-.1,-.6,.35,-.27);
    oval(.4,-.06,.07,.07,'#393d50');
  }else if(l===5){
    for(let i=0;i<14;i++){const a=i*Math.PI/7;triangle(Math.cos(a)*.57,Math.sin(a)*.57,Math.cos(a-.1)*.82,Math.sin(a-.1)*.82,Math.cos(a+.12)*.57,Math.sin(a+.12)*.57);}
    oval(0,0,.62,.6);oval(0,.24,.45,.26,'#fff7d5');
    for(let x of [-.25,0,.25])oval(x,-.26,.04,.04,'#756d42');
  }else if(l===6){
    oval(-.12,.2,.46,.46);oval(.13,-.32,.34,.33);oval(.36,-.2,.19,.12,'#e6d5c1');
    oval(-.48,.47,.28,.1);oval(.27,.45,.28,.12);oval(.38,-.27,.06,.05,'#393d50');
    c.lineWidth=.025;for(let i=0;i<3;i++)line(.35,-.17+i*.06,.65,-.23+i*.12);
  }else{
    triangle(-.43,.04,-.84,-.26,-.76,.36);oval(.08,.02,.6,.31);
    triangle(-.05,-.2,.13,-.62,.29,-.2);triangle(.06,.23,.32,.52,.39,.19);
    if(l===7){oval(.62,0,.24,.09);c.fillStyle=p.shade;}
    if(l===8){oval(.35,-.04,.13,.08,'#fff');oval(.06,.17,.34,.12,'#fff');}
    if(l===9){oval(.29,.13,.33,.13,'#9fc6e5');c.strokeStyle='#397bb5';c.lineWidth=.025;for(let j=0;j<3;j++)line(.05,.1+j*.06,.52,.1+j*.04);}
    oval(.47,-.09,.045,.045,'#233247');
  }
  if([1,2,3,5].includes(l)){oval(-.15,-.04,.045,.055,'#393d50');oval(.15,-.04,.045,.055,'#393d50');}
  c.restore();
}
function paintPlant(c,l,r){
  const p=PLANTS[l];circle(c,0,0,r,p.color);c.save();c.scale(r,r);
  const leaf=(x,y,rx,ry,angle=0,color=p.shade)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill();};
  const stem=(x,y,xx,yy,width=.08,color='#568445')=>{c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();};
  if(l===0){
    leaf(0,.05,.32,.48,.45);stem(-.08,.37,.12,-.26,.035,'#cfad7c');
  }else if(l===1){
    stem(0,.65,0,-.12);leaf(-.23,-.13,.31,.15,.55);leaf(.24,-.33,.32,.15,-.55);
    leaf(0,.65,.44,.08,0,'#b28b65');
  }else if(l===2){
    for(let i=-2;i<=2;i++){stem(i*.07,.6,i*.27,-.55+Math.abs(i)*.13,.085);}
  }else if(l===3){
    stem(0,.66,.05,-.1);for(let i=0;i<3;i++){const a=-Math.PI/2+i*Math.PI*2/3;leaf(Math.cos(a)*.29,Math.sin(a)*.29-.12,.3,.25,a);}
  }else if(l===4){
    stem(-.18,.7,.18,-.66,.06);for(let i=0;i<5;i++){const y=.4-i*.22,x=-.1+i*.06,w=.28-i*.035;leaf(x-w*.65,y-.06,w,.085,.5);leaf(x+w*.7,y-.09,w,.085,-.5);}
  }else if(l===5){
    stem(0,.65,0,-.2,.1);leaf(-.22,.36,.28,.12,.5, '#65a55c');leaf(.22,.48,.28,.12,-.5,'#65a55c');
    for(let i=0;i<12;i++){const a=i*Math.PI/6;leaf(Math.cos(a)*.36,Math.sin(a)*.36-.23,.22,.12,a);}
    leaf(0,-.23,.25,.25,0,'#876139');for(let i=0;i<7;i++){const a=i*Math.PI*2/7;leaf(Math.cos(a)*.14,Math.sin(a)*.14-.23,.025,.025,0,'#dfb66a');}
  }else if(l===6){
    stem(0,.65,0,-.55,.32,p.shade);stem(-.06,.1,-.46,.1,.21,p.shade);stem(-.46,.1,-.46,-.27,.21,p.shade);stem(.08,.33,.47,.33,.2,p.shade);stem(.47,.33,.47,-.04,.2,p.shade);
    for(let y=-.4;y<.6;y+=.2){stem(-.08,y,-.17,y-.06,.025,'#e6f3d8');stem(.08,y,.18,y-.05,.025,'#e6f3d8');}
  }else{
    stem(0,.68,0,-.3,l===9?.23:.13,'#92704d');
    const canopy=l===7?.18:-.23;
    leaf(-.3,canopy,.37,.36);leaf(.3,canopy,.37,.36);leaf(0,canopy-.21,.43,.43);
    if(l===9){leaf(-.46,-.25,.27,.29);leaf(.46,-.25,.27,.29);}
    leaf(-.13,canopy-.34,.22,.13,-.3,'#ffffff30');
  }
  c.restore();
}
function planet(c,l,x,y,r,label){
  const p=kind(l);c.save();c.translate(x,y);
  if(isGlyphMode(mode)){paintGlyph(c,l,0,0,r,mode,p.shade);c.restore();return;}
  if(mode==='plant'){paintPlant(c,l,r);c.restore();return;}
  if(mode==='ocean'){paintOcean(c,l,r);c.restore();return;}
  if(mode==='fruit'){paintFruit(c,l,r);c.restore();return;}
  if(mode!=='planet'){
    circle(c,0,0,r,p.color);c.strokeStyle=p.shade;c.lineWidth=2;c.beginPath();c.arc(0,0,r-1,0,Math.PI*2);c.stroke();
    const text=label===undefined?p.name:label;
    c.fillStyle='#302941';c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.min(r*.95,r*1.5/text.length)+'px system-ui';c.fillText(text,0,r*.04);c.restore();return;
  }
  if(l===10){
    c.save();c.rotate(-.35);c.strokeStyle='#bea2ef';c.lineWidth=r*.14;c.beginPath();c.ellipse(0,0,r*.92,r*.57,0,0,Math.PI*2);c.stroke();
    c.strokeStyle='#efbc86';c.lineWidth=r*.07;c.beginPath();c.ellipse(0,0,r*.96,r*.32,0,0,Math.PI*2);c.stroke();c.restore();
    circle(c,0,0,r*.56,'#241b38');circle(c,-r*.16,-r*.04,r*.04,'#e5d5ff');circle(c,r*.16,-r*.04,r*.04,'#e5d5ff');
    c.strokeStyle='#c3abed';c.lineWidth=r*.025;c.beginPath();c.arc(0,r*.05,r*.1,0,Math.PI);c.stroke();c.restore();return;
  }
  if(l===8||l===9){
    c.fillStyle=l===8?'#efae39':'#dc6272';
    for(let i=0;i<12;i++){const a=i*Math.PI/6;c.beginPath();c.moveTo(Math.cos(a-.16)*r*.76,Math.sin(a-.16)*r*.76);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);c.lineTo(Math.cos(a+.16)*r*.76,Math.sin(a+.16)*r*.76);c.fill();}
    r*=.81;
  }
  if(l===6){c.save();c.rotate(-.35);c.strokeStyle='#c8a5d3';c.lineWidth=r*.22;c.beginPath();c.ellipse(0,0,r*1.37,r*.40,0,0,Math.PI*2);c.stroke();c.restore();}
  c.shadowColor=p.shade+'35';c.shadowBlur=9;c.shadowOffsetY=4;
  const g=c.createRadialGradient(-r*.38,-r*.42,r*.1,0,0,r);g.addColorStop(0,p.color);g.addColorStop(.72,p.color);g.addColorStop(1,p.shade);circle(c,0,0,r,g);c.shadowBlur=0;c.shadowOffsetY=0;
  c.save();c.beginPath();c.arc(0,0,r-.8,0,Math.PI*2);c.clip();
  if(l===4){c.fillStyle='#8fb79c';c.beginPath();c.moveTo(-r*.8,-r*.5);c.lineTo(-r*.23,-r*.87);c.lineTo(r*.05,-r*.5);c.lineTo(-r*.28,-r*.16);c.lineTo(-r*.53,-r*.08);c.lineTo(-r*.64,r*.32);c.lineTo(-r*.91,r*.1);c.fill();c.beginPath();c.ellipse(r*.65,r*.48,r*.36,r*.54,-.5,0,Math.PI*2);c.fill();}
  else if(l===7||l===3||l===5){c.strokeStyle=p.shade+'70';c.lineWidth=r*.16;for(let i=-2;i<3;i++){c.beginPath();c.ellipse(0,i*r*.43,r*1.2,r*.15,.12,0,Math.PI);c.stroke();}}
  else if(l===2){c.strokeStyle='#d7b582';c.lineWidth=r*.13;for(let i=-1;i<=1;i++){c.beginPath();c.ellipse(0,i*r*.47,r*1.1,r*.2,-.25,0,Math.PI);c.stroke();}}
  else if(l<2){circle(c,-r*.43,-r*.3,r*.18,p.shade+'55');circle(c,r*.48,r*.2,r*.12,p.shade+'55');circle(c,-r*.18,r*.55,r*.12,p.shade+'35');}
  circle(c,-r*.35,-r*.59,r*.16,'#ffffff3d');c.restore();
  const eyeY=r*.06,eyeX=r*.25;
  circle(c,-eyeX,eyeY,Math.max(1.5,r*.055),'#555067');circle(c,eyeX,eyeY,Math.max(1.5,r*.055),'#555067');
  c.strokeStyle='#66596b';c.lineWidth=Math.max(1.1,r*.027);c.lineCap='round';c.beginPath();c.arc(0,r*.13,r*.115,.1,Math.PI-.1);c.stroke();
  c.globalAlpha=.5;circle(c,-r*.40,r*.23,r*.10,'#efa6ab');circle(c,r*.40,r*.23,r*.10,'#efa6ab');c.globalAlpha=1;
  if(l===6){c.save();c.rotate(-.35);c.strokeStyle='#e2cbed';c.lineWidth=r*.13;c.beginPath();c.ellipse(0,0,r*1.37,r*.40,0,0,Math.PI);c.stroke();c.restore();}c.restore();
}
function drawSmall(el,l,r=20,label){const c=el.getContext('2d');c.clearRect(0,0,el.width,el.height);planet(c,l,el.width/2,el.height/2,r,label);}
function buildCollection(){
  const list=$('planet-list'),type=baseMode(mode);
  const count=type==='double'?18:type==='letter'?26:type==='fruit'?FRUITS.length:type==='ocean'?OCEAN.length:type==='plant'?PLANTS.length:PLANETS.length;
  list.className=['ocean','plant'].includes(type)?'double-collection ocean-collection':['double','fruit'].includes(type)?'double-collection':'';
  $('help-dialog').className=['double','fruit','ocean','plant'].includes(type)?'double-help':'';
  list.textContent='';
  for(let l=0;l<count;l++){
    const label=type==='double'&&l>=14?2**(l-10)+'K':kind(l).name;
    const item=document.createElement('div');item.className='planet-item';
    item.innerHTML='<canvas width="112" height="112"></canvas><span></span>';
    list.append(item);item.querySelector('span').textContent=label;
    drawSmall(item.querySelector('canvas'),l,type==='double'||l!==6?37:32,label);
  }
}
const goal=document.createElement('canvas');goal.width=180;goal.height=180;goal.style.width='90px';goal.style.height='90px';$('goal-art').append(goal);drawSmall(goal,4,63);
const demo=$('demo').getContext('2d');planet(demo,1,32,36,19);planet(demo,1,89,36,19);planet(demo,2,180,36,26);demo.font='18px system-ui';demo.fillStyle='#b0a4b9';demo.fillText('+',57,41);demo.fillText('→',125,41);
function update(){
  updateBomb();
  $('score').innerHTML=score+'<span>颗</span>';$('best').textContent=best;
  const type=baseMode(mode);
  $('found').textContent=type==='plant'?discovered.size+' / '+PLANTS.length+' 已发现':type==='ocean'?discovered.size+' / '+OCEAN.length+' 已发现':type==='fruit'?discovered.size+' / '+FRUITS.length+' 已发现':type==='planet'?discovered.size+' / '+PLANETS.length+' 已发现':
    (type==='letter'?'最高字母 ':'最大数字 ')+kind(Math.max(0,...discovered)).name;
  const label=type==='plant'?'植物合成':type==='ocean'?'海洋动物合成':type==='fruit'?'水果合成':type==='double'?'倍增数字球':type==='letter'?'字母模式':type==='number'?'数字模式':'星球模式';
  $('mode-picker').textContent=(isGlyphMode(mode)?'字形·':'')+label+' ▾';
  canvas.setAttribute('aria-label',label+'。左右方向键移动，空格投放，S 摇一摇，B 炸弹，M 切换模式。');
  $('collection-title').textContent=type==='plant'?'植物成长图鉴 · 种子到大树':type==='ocean'?'海洋动物图鉴 · 虾到蓝鲸':type==='fruit'?'水果成长图鉴 · 蓝莓到大西瓜':type==='letter'?'字母成长图鉴 A–Z':type==='double'?'倍增数字球图鉴':type==='number'?'数字成长图鉴（可继续升级）':'星球成长图鉴';
  const fruit=type==='fruit',ocean=type==='ocean',plant=type==='plant';
  $('game-title').textContent=plant?'植物合成乐':ocean?'海洋动物合成':fruit?'水果合成乐':'星球碰碰乐';
  $('game-tagline').textContent=plant?'从一颗种子开始，合成茂盛大树！':ocean?'从一只虾开始，合成大蓝鲸！':fruit?'从一颗蓝莓开始，合成你的大西瓜！':'让一样的星球碰一碰，合成更大的惊喜！';
  $('goal-title').textContent=plant?'合成大树':ocean?'合成蓝鲸':fruit?'合成大西瓜':'遇见蓝色地球';
  $('help-intro').textContent=plant?'左右移动选位置，确认或轻点投放。两个相同植物合成下一级，大树是终点！':ocean?'左右移动选位置，确认或轻点投放。两个相同海洋动物合成下一级，蓝鲸是终点！':fruit?'左右移动选择位置，确认或轻点投放水果。两个相同水果合成下一级，从蓝莓开始，向大西瓜出发！':'移动鼠标或手指选好位置，轻点投放。两颗相同的小伙伴碰在一起，就会合成更大的小伙伴！';
  $('hint').textContent=plant?'↔ 移动选位置 · 轻点放下植物':ocean?'↔ 移动选位置 · 轻点放下海洋动物':fruit?'↔ 移动选位置 · 轻点放下水果':'↔ 移动选位置 · 轻点放下星球';
  drawSmall(goal,plant?9:ocean?9:fruit?8:4,63);
  demo.clearRect(0,0,220,72);planet(demo,0,32,36,19);planet(demo,0,89,36,19);planet(demo,1,180,36,26);demo.font='18px system-ui';demo.fillStyle='#b0a4b9';demo.fillText('+',57,41);demo.fillText('→',125,41);
  const count=[0,1,2,3,4].filter(l=>discovered.has(l)).length;
  $('progress').style.width=count/5*100+'%';$('progress-text').textContent=discovered.has(4)?'地球已发现，继续探索吧！':'已发现 '+count+' / 5 种星球';
  if(plant){$('progress').style.width=discovered.size/PLANTS.length*100+'%';$('progress-text').textContent=discovered.has(9)?'大树已合成，太棒啦！':'已发现 '+discovered.size+' / 10 种植物';}
  if(ocean){$('progress').style.width=discovered.size/OCEAN.length*100+'%';$('progress-text').textContent=discovered.has(9)?'蓝鲸已合成，太棒啦！':'已发现 '+discovered.size+' / 10 种海洋动物';}
  if(fruit){$('progress').style.width=discovered.size/FRUITS.length*100+'%';$('progress-text').textContent=discovered.has(8)?'大西瓜已合成，太棒啦！':'已发现 '+discovered.size+' / 9 种水果';}
  [...$('planet-list').children].forEach((el,i)=>{el.className='planet-item '+(discovered.has(i)?'active':'locked');});drawSmall($('next'),nextLevel,15);
}
function soundButton(){
  $('sound').setAttribute('aria-pressed',String(sound));
  $('sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');
  $('sound').style.background=sound?'#e6ddf1':'transparent';
}
function unlockAudio(){
  if(!sound)return;
  try{if(!audioContext)audioContext=new(window.AudioContext||window.webkitAudioContext)();
    if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
  }catch(error){$('status').textContent='此浏览器暂不支持音效，仍可继续游戏';}
}
function beep(kind,l=0){
  if(!sound)return;unlockAudio();if((!audioContext||audioContext.state!=='running'))return;
  const notes=kind==='shake'?[294,392,294]:kind==='bomb'?[220,165,110]:kind==='merge'?[440,554,659]:kind==='end'?[523,440,349]:kind==='start'?[392,523]:[300,220];
  try{notes.forEach((frequency,i)=>{
    const time=audioContext.currentTime+i*.09,o=audioContext.createOscillator(),g=audioContext.createGain();
    o.type='sine';o.frequency.setValueAtTime(frequency*(kind==='merge'?1+Math.min(l,30)*.06:1),time);
    g.gain.setValueAtTime(.001,time);g.gain.exponentialRampToValueAtTime(.055,time+.012);g.gain.exponentialRampToValueAtTime(.001,time+.18);
    o.connect(g);g.connect(audioContext.destination);o.start(time);o.stop(time+.2);o.onended=()=>{o.disconnect();g.disconnect();};
  });}catch(error){}
}
function saveGame(){
  try{localStorage.setItem(mode+'-save',JSON.stringify({version:1,bombGiftClaimed,shakeGiftClaimed,bombRefill20261105,shakes,mergeCount,shakeTicks,bombs,score,best,balls,level,nextLevel,aim,cooldown,overTicks,ended,discovered:[...discovered]}));
    localStorage.setItem(mode+'-best',String(best));return true;
  }catch(error){$('save-status').textContent='浏览器存储不可用，本次进度无法保存';return false;}
}
function restoreGame(){
  try{
    const saved=JSON.parse(localStorage.getItem(mode+'-save'));
    if(!saved)return;
    const limit=maxLevel(mode);
    const validLevel=n=>Number.isSafeInteger(n)&&n>=0&&n<=limit;
    const count=n=>Number.isSafeInteger(n)&&n>=0;
    if((saved.shakes!==undefined&&!count(saved.shakes))||(saved.mergeCount!==undefined&&(!count(saved.mergeCount)||saved.mergeCount>4))||(saved.shakeTicks!==undefined&&(!count(saved.shakeTicks)||saved.shakeTicks>48))||(saved.bombs!==undefined&&!count(saved.bombs))||saved.version!==1||!count(saved.score)||!count(saved.best)||!validLevel(saved.level)||!validLevel(saved.nextLevel)||!Number.isFinite(saved.aim)||saved.aim<0||saved.aim>WIDTH||!count(saved.cooldown)||saved.cooldown>42||!count(saved.overTicks)||saved.overTicks>151||typeof saved.ended!=='boolean'||!Array.isArray(saved.discovered)||!saved.discovered.every(validLevel)||!Array.isArray(saved.balls)||saved.balls.length>500||!saved.balls.every(b=>b&&validLevel(b.level)&&['x','y','vx','vy'].every(k=>Number.isFinite(b[k])&&Math.abs(b[k])<10000)&&count(b.age)))throw new Error('Invalid save');
    shakes=saved.shakes===undefined?3:saved.shakes;mergeCount=saved.mergeCount===undefined?0:saved.mergeCount;shakeTicks=saved.shakeTicks===undefined?0:saved.shakeTicks;
    bombRefill20261105=saved.bombRefill20261105===true;
    bombs=saved.bombs===undefined?0:saved.bombs;bombMode=false;bombGiftClaimed=saved.bombGiftClaimed===true;shakeGiftClaimed=saved.shakeGiftClaimed===true;
    ({score,balls,level,nextLevel,aim,cooldown,overTicks,ended}=saved);best=Math.max(best,saved.best,score);discovered=new Set(saved.discovered);paused=!ended;
    $('hint').style.opacity=balls.length?0:1;$('pause').textContent=paused?'▷ 继续':'Ⅱ 暂停';
    setOverlay(ended?'上次旅程已完成':'欢迎回来，小宇航员！','已恢复 '+score+' 颗星光和当前进度。',ended?'再玩一次':'继续探索');return true;
  }catch(error){$('save-status').textContent='存档无法读取，已开启新旅程';}
}
function grantBombGift(){
  if(ended||bombGiftClaimed)return false;
  try{
    if(localStorage.getItem('bomb-gift-20261006'))return false;
    const saved=JSON.parse(localStorage.getItem(mode+'-save'));
    if(!saved||saved.bombGiftClaimed||!Number.isSafeInteger(bombs+100))return false;
    // Store the gift and its receipt together before changing the live game.
    localStorage.setItem(mode+'-save',JSON.stringify({...saved,bombs:bombs+100,bombGiftClaimed:true}));
    bombs+=100;bombGiftClaimed=true;
    try{localStorage.setItem('bomb-gift-20261006','claimed');}catch(error){}
    $('overlay-copy').textContent='已补给 100 颗炸弹，当前分数和棋盘全部保留。';
    return true;
  }catch(error){$('save-status').textContent='炸弹补给未保存，请检查浏览器存储后重试';return false;}
}
function refillBombs(){
  if(bombRefill20261105)return false;
  try{
    const saved=JSON.parse(localStorage.getItem(mode+'-save'));
    if(!saved||saved.bombRefill20261105)return false;
    // Commit only the supply and receipt; preserve every other saved field.
    localStorage.setItem(mode+'-save',JSON.stringify({...saved,bombs:100,bombRefill20261105:true}));
    bombs=100;bombRefill20261105=true;updateBomb();return true;
  }catch(error){$('save-status').textContent='炸弹补给未保存，请检查浏览器存储后重试';return false;}
}
function grantShakeGift(){
  if(ended||shakeGiftClaimed)return false;
  try{
    if(localStorage.getItem('shake-gift-202610006'))return false;
    const saved=JSON.parse(localStorage.getItem(mode+'-save'));
    if(!saved||saved.shakeGiftClaimed||!Number.isSafeInteger(shakes+1000))return false;
    // Store the gift and its receipt together before changing the live game.
    localStorage.setItem(mode+'-save',JSON.stringify({...saved,shakes:shakes+1000,shakeGiftClaimed:true}));
    shakes+=1000;shakeGiftClaimed=true;
    try{localStorage.setItem('shake-gift-202610006','claimed');}catch(error){}
    $('overlay-copy').textContent='已补给 1000 次摇一摇，当前分数和棋盘全部保留。';
    return true;
  }catch(error){$('save-status').textContent='摇一摇补给未保存，请检查浏览器存储后重试';return false;}
}
function merged(b){const earned=Math.min(Number.MAX_SAFE_INTEGER,2**Math.min(b.level,50)*5);score=Math.min(Number.MAX_SAFE_INTEGER,score+earned);discovered.add(b.level);if(score>best)best=score;
  $('status').textContent=(mode==='plant'&&b.level===9?'✦ 太棒啦！合成终极大树！ ':mode==='ocean'&&b.level===9?'✦ 太棒啦！合成终极蓝鲸！ ':mode==='fruit'&&b.level===8?'✦ 太棒啦！合成终极大西瓜！ ':'✦ 好棒！合成了')+kind(b.level).name+'，收获 '+earned+' 颗星光';
  mergeCount++;if(mergeCount===5){mergeCount=0;shakes++;$('status').textContent+=' · 摇一摇 +1';}
  if(b.level===(baseMode(mode)==='letter'?3:7)){bombs++;$('status').textContent+=' · 获得 1 颗炸弹！';}
  for(let i=0;i<12;i++){const a=i*Math.PI/6;particles.push({x:b.x,y:b.y,vx:Math.cos(a)*3,vy:Math.sin(a)*3,life:36,color:kind(b.level).shade});}beep('merge',b.level);update();saveGame();
}
function requestDrop(x=aim){
  if(bombMode||paused||ended||document.querySelector('dialog[open]'))return false;
  if(cooldown>0){
    pendingDrop=x;
    $('status').textContent='已收到投放，准备好后自动放下';
    return true;
  }
  return drop(x);
}
function flushDrop(){
  if(cooldown===0&&pendingDrop!==null){const x=pendingDrop;pendingDrop=null;drop(x);}
}
function drop(x=aim){if(classicActive||bombMode||paused||ended||cooldown>0||document.querySelector('dialog[open]'))return false;const r=kind(level).r;aim=Math.max(r+9,Math.min(WIDTH-r-9,x));balls.push(makePlanet(level,aim,45));discovered.add(level);level=nextLevel;nextLevel=Math.floor(Math.random()*3);cooldown=42;$('hint').style.opacity=0;beep('drop');update();saveGame();return true;}
function setOverlay(title,copy,button){$('overlay-title').textContent=title;$('overlay-copy').textContent=copy;$('resume').textContent=button;$('overlay').hidden=false;}
function togglePause(){if(ended)return;pendingDrop=null;bombMode=false;paused=!paused;updateBomb();$('pause').textContent=paused?'▷ 继续':'Ⅱ 暂停';if(paused)setOverlay('休息一下','小星球会在这里等你','继续探索');else $('overlay').hidden=true;saveGame();}
function reset(persist=true){pendingDrop=null;shakes=3;mergeCount=0;shakeTicks=0;bombs=0;bombMode=false;bombTarget=0;balls=[];particles=[];score=0;level=0;nextLevel=0;aim=240;paused=false;ended=false;cooldown=0;overTicks=0;discovered=new Set([0]);$('overlay').hidden=true;$('pause').textContent='Ⅱ 暂停';$('hint').style.opacity=1;$('status').textContent=mode==='plant'?'✧ 两个相同植物合成下一级，从种子向大树出发！':mode==='ocean'?'✧ 两个相同海洋动物合成下一级，从虾向蓝鲸出发！':mode==='fruit'?'✧ 两个相同水果合成下一级，从蓝莓向大西瓜出发！':mode==='double'?'✧ 两颗相同的数字球相碰，合成翻倍！':baseMode(mode)==='letter'?'✧ 两个相同字母合成下一个字母，向 Z 出发！':baseMode(mode)==='number'?'✧ 两个相同数字合成下一个数字':'✧ 两颗相同的星球，会变成一颗新星球';update();if(persist){saveGame();beep('start');}}
function isDropMode(value){return ['planet','fruit','ocean','plant','number','double','letter','number-glyph','letter-glyph'].includes(value);}
function switchMode(next){
  if(!isDropMode(next))return false;
  if(next===mode)return true;
  if(!saveGame())return false;
  mode=next;best=0;bombGiftClaimed=false;shakeGiftClaimed=false;bombRefill20261105=false;
  try{const n=Number(localStorage.getItem(mode+'-best'));if(Number.isSafeInteger(n)&&n>=0)best=n;localStorage.setItem('game-mode',mode);}catch(error){}
  planetSprites.clear();lastDrawKey='';reset(false);if(restoreGame()&&!['double','fruit','ocean','plant'].includes(mode))refillBombs();buildCollection();update();return true;
}
function useShake(){
  if(shakes<1||shakeTicks>0||bombMode||paused||ended||balls.length===0||document.querySelector('dialog[open]'))return false;
  shakes--;shakeTicks=48;overTicks=0;
  if(window.matchMedia&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&canvas.parentElement.animate)canvas.parentElement.animate([{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(-3px)'},{transform:'translateX(0)'}],{duration:600});
  $('status').textContent='↔ 摇一摇，让相同的小伙伴靠近！';beep('shake');updateBomb();saveGame();return true;
}
function updateBomb(){
  $('shake').textContent='↔ 摇一摇 '+shakes;
  $('shake').setAttribute('aria-label','摇一摇，剩余 '+shakes+' 次，每 5 次合成奖励 1 次');
  $('shake').disabled=shakes<1||shakeTicks>0||bombMode||paused||ended||balls.length===0;
  $('bomb').textContent=bombMode?'取消消除':'💣 '+bombs;
  $('bomb').setAttribute('aria-pressed',String(bombMode));
  $('bomb').setAttribute('aria-label',bombMode?'取消消除':'使用炸弹，剩余 '+bombs+' 颗');
  $('bomb').disabled=!bombMode&&(bombs===0||balls.length===0||paused||ended);
}
function toggleBomb(){
  if(paused||ended||document.querySelector('dialog[open]'))return;
  if(!bombMode&&(bombs===0||balls.length===0))return;
  pendingDrop=null;bombMode=!bombMode;bombTarget=0;updateBomb();
  $('status').textContent=bombMode?'点选星球消除；← → 选目标，A / 空格确认，B 取消':'已取消消除，继续投放吧';
}
function selectBombTarget(direction){
  if(!bombMode||!balls.length)return;
  bombTarget=(bombTarget+direction+balls.length)%balls.length;
  $('status').textContent='已选中 '+kind(balls[bombTarget].level).name+'（'+(bombTarget+1)+' / '+balls.length+'），按 A / 空格消除';
}
function removePlanet(index){
  if(!bombMode||bombs<1||paused||ended||document.querySelector('dialog[open]')||!Number.isInteger(index)||index<0||index>=balls.length)return false;
  const [b]=balls.splice(index,1);bombs--;bombMode=false;overTicks=0;
  for(let i=0;i<16;i++){const a=i*Math.PI/8;particles.push({x:b.x,y:b.y,vx:Math.cos(a)*3,vy:Math.sin(a)*3,life:36,color:kind(b.level).shade});}
  $('status').textContent='✦ 已消除'+kind(b.level).name+'，腾出新空间！';beep('bomb');update();saveGame();return true;
}
// Render each planet once; frames only copy these small cached bitmaps.
const planetSprites=new Map();
const background=document.createElement('canvas');background.width=WIDTH;background.height=HEIGHT;
const bg=background.getContext('2d');bg.fillStyle='#f6f2fc';bg.fillRect(0,0,WIDTH,HEIGHT);
for(let i=0;i<37;i++){const x=(i*137+23)%WIDTH,y=(i*193+167)%HEIGHT;bg.fillStyle=i%3===0?'#d9cfeb':'#e7dff0';if(i%4===0){bg.fillRect(x-3,y,7,1);bg.fillRect(x,y-3,1,7);}else circle(bg,x,y,1.5,bg.fillStyle);}
function drawPlanet(l,x,y){
  let image=planetSprites.get(l);
  if(!image){
    image=document.createElement('canvas');image.width=image.height=Math.ceil((kind(l).r+36)*2);
    planet(image.getContext('2d'),l,image.width/2,image.height/2,kind(l).r);
    // Bound the cache even when numeric levels grow beyond the planet chart.
    if(planetSprites.size>=32)planetSprites.delete(planetSprites.keys().next().value);
    planetSprites.set(l,image);
  }
  ctx.drawImage(image,x-image.width/2,y-image.height/2);
}
function draw(){
 ctx.drawImage(background,0,0);
 ctx.strokeStyle=overTicks>0?'#e6a0a7':'#dbd0e7';ctx.lineWidth=1;ctx.setLineDash([5,7]);ctx.beginPath();ctx.moveTo(15,LIMIT);ctx.lineTo(WIDTH-15,LIMIT);ctx.stroke();ctx.setLineDash([]);ctx.font='11px system-ui';ctx.fillStyle='#b6a7c6';ctx.fillText('星 光 线',17,LIMIT-12);
 if(!ended&&!bombMode){const r=kind(level).r,x=Math.max(r+9,Math.min(WIDTH-r-9,aim));ctx.save();ctx.strokeStyle='#c6b5da';ctx.setLineDash([3,7]);ctx.beginPath();ctx.moveTo(x,65);ctx.lineTo(x,HEIGHT-12);ctx.stroke();ctx.restore();ctx.globalAlpha=cooldown>0?.35:1;drawPlanet(level,x,43);ctx.globalAlpha=1;ctx.fillStyle='#b6a0cc';ctx.beginPath();ctx.moveTo(x-4,10);ctx.lineTo(x+4,10);ctx.lineTo(x,15);ctx.fill();}
 for(const b of balls)drawPlanet(b.level,b.x,b.y);
 if(bombMode&&balls[bombTarget]){const b=balls[bombTarget];ctx.strokeStyle='#8460b3';ctx.lineWidth=3;ctx.setLineDash([6,4]);ctx.beginPath();if(isGlyphMode(mode)){const bounds=bodyBounds(b.level,mode);ctx.rect(b.x+bounds.left-4,b.y+bounds.top-4,bounds.right-bounds.left+8,bounds.bottom-bounds.top+8);}else ctx.arc(b.x,b.y,kind(b.level).r+5,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
 for(const p of particles){ctx.globalAlpha=p.life/36;circle(ctx,p.x,p.y,2.5,p.color);}ctx.globalAlpha=1;
}
// Standard mapping: left stick / D-pad, south face button, Start.
const STICK_DEADZONE=.2;
let padKey=null,padButtons=[],padMessage='',padStick=null;
function pollGamepad(elapsed){
  if(typeof window!=='undefined'&&window.nativeTV){
    if(!classicActive&&!paused&&!ended&&!bombMode&&!document.querySelector('dialog[open]'))aim=Math.max(30,Math.min(WIDTH-30,aim+(window.tvAxis||0)*300*elapsed/1000));
    return;
  }
  let pads=[];
  try{pads=Array.from(navigator.getGamepads?navigator.getGamepads():[]).filter(p=>p&&p.connected);}catch(error){}
  const pad=pads.find(p=>p.mapping==='standard');
  const key=pad?pad.index+':'+pad.id:null;
  const message=pad?'手柄已连接 · 左摇杆 / 方向键移动 · A / × 投放 · B 炸弹 · X 摇一摇 · Select 模式 · Start 暂停':pads.length?'此手柄按键布局未识别，请使用标准手柄模式':'手柄未就绪 · 连接后按一下手柄按键';
  if(message!==padMessage){$('gamepad-status').textContent=message;padMessage=message;}
  const changed=key!==padKey;
  if(changed&&padKey!==null&&!classicActive&&!paused&&!ended)togglePause();
  const buttons=pad?pad.buttons.map(b=>b.pressed):[];
  const pressed=i=>!changed&&buttons[i]&&!padButtons[i];
  const stickDirection=pad&&classicActive?direction2048(pad.axes[0],pad.axes[1]):null;
  const stickPressed=!changed&&stickDirection!==padStick?stickDirection:null;
  padStick=stickDirection;
  padKey=key;
  if(pad&&!document.hidden&&document.hasFocus()){
    const dialog=document.querySelector('dialog[open]');
    if(dialog){
      if(pressed(1)||pressed(9))dialog.close();
      else if(pressed(0)){
        const focused=document.activeElement;
        if((focused&&focused.tagName)==='BUTTON'&&dialog.contains(focused))focused.click();
        else {const first=dialog.querySelector('button');if(first)first.focus();}
      }
      const choices=[...dialog.querySelectorAll('button')];
      if(pressed(14)||pressed(15)||(classicActive&&(pressed(12)||pressed(13)))){
        const index=choices.indexOf(document.activeElement);
        const choice=choices[(index+(pressed(14)||pressed(12)?-1:1)+choices.length)%choices.length];if(choice)choice.focus();
      }
    }else if(pressed(8)){$('mode-dialog').showModal();}
    else if(classicActive){
      const direction=pressed(12)?'up':pressed(13)?'down':pressed(14)?'left':pressed(15)?'right':stickPressed;
      if(pressed(9)||pressed(1))classicUI.menu();
      else if(pressed(0))classicUI.confirm();
      else if(direction)classicUI.move(direction);
    }
    else if(pressed(9)){togglePause();}
    else if(pressed(0)&&(paused||ended)){ended?reset():togglePause();}
    else if(!paused&&!ended&&pressed(2)){useShake();}
    else if(!paused&&!ended&&pressed(1)){toggleBomb();}
    else if(!paused&&!ended&&bombMode){
      if(pressed(14)||pressed(12))selectBombTarget(-1);
      if(pressed(15)||pressed(13))selectBombTarget(1);
      if(pressed(0))removePlanet(bombTarget);
    }
    else if(!paused&&!ended){
      const axis=Number.isFinite(pad.axes[0])?pad.axes[0]:0;
      const stick=Math.abs(axis)>STICK_DEADZONE?Math.sign(axis)*(Math.min(1,Math.abs(axis))-STICK_DEADZONE)/(1-STICK_DEADZONE):0;
      const direction=buttons[14]||buttons[15]?Number(!!buttons[15])-Number(!!buttons[14]):stick;
      const r=kind(level).r;
      aim=Math.max(r+9,Math.min(WIDTH-r-9,aim+direction*300*elapsed/1000));
      if(pressed(0))requestDrop();
    }
  }
  // Always sample held buttons, including while dialogs or another window have focus.
  padButtons=buttons;
}
window.addEventListener('blur',()=>{if(!classicActive&&!paused&&!ended)togglePause();});

let previous=0,accumulator=0,frameId=0,idleTimer=0,lastDrawKey='',previousInput=0;
function stopFrames(){cancelAnimationFrame(frameId);clearTimeout(idleTimer);frameId=0;idleTimer=0;previous=0;previousInput=0;accumulator=0;}
function wakeFrames(){stopFrames();if(!document.hidden)frameId=requestAnimationFrame(frame);}

function frame(now){
 if(document.hidden){stopFrames();return;}
 // Read button edges every display frame, independently of the paint throttle.
 const inputElapsed=previousInput?Math.min(now-previousInput,50):0;previousInput=now;pollGamepad(inputElapsed);
 if(classicActive){
   if(padKey!==null)frameId=requestAnimationFrame(frame);
   else idleTimer=setTimeout(()=>{frameId=requestAnimationFrame(frame);},100);
   return;
 }
 // Cap painting at 30 fps even on 120/144 Hz screens; physics stays at 60 Hz.
 if(previous&&now-previous<1000/30-1){frameId=requestAnimationFrame(frame);return;}
 const elapsed=previous?Math.min(now-previous,50):0;previous=now;
 const running=!bombMode&&!paused&&!ended&&!document.querySelector('dialog[open]');
 if(running){accumulator+=elapsed;while(accumulator>=1000/60){accumulator-=1000/60;if(cooldown>0)cooldown--;flushDrop();if(shakeTicks>0){shakeBodies(balls,shakeTicks);shakeTicks--;if(shakeTicks===0)updateBomb();}advance(balls,merged,mode);for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.vy+=.03;p.life--;}particles=particles.filter(p=>p.life>0);const overflow=balls.some(b=>b.age>160&&b.y+bodyBounds(b.level,mode).top<LIMIT);overTicks=overflow?overTicks+1:0;if(overTicks>150){ended=true;updateBomb();beep('end');saveGame();setOverlay('这次旅程，真棒！','你收集了 '+score+' 颗星光。准备好探索新的宇宙了吗？','再玩一次');accumulator=0;break;}}}else {accumulator=0;pendingDrop=null;}
 const drawKey=[mode,paused,ended,bombMode,bombTarget,aim,balls.length].join(':');
 if(running||drawKey!==lastDrawKey){draw();lastDrawKey=drawKey;}
 if(running||padKey!==null)frameId=requestAnimationFrame(frame);
 else idleTimer=setTimeout(()=>{frameId=requestAnimationFrame(frame);},100);
}
function pointerX(e){const rect=canvas.getBoundingClientRect();return Math.max(0,Math.min(WIDTH,(e.clientX-rect.left)*WIDTH/rect.width));}
canvas.addEventListener('pointermove',e=>{aim=pointerX(e);});
canvas.addEventListener('pointerdown',e=>{e.preventDefault();canvas.focus({preventScroll:true});aim=pointerX(e);canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointerup',e=>{
  if(!bombMode){requestDrop(pointerX(e));return;}
  const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*WIDTH/rect.width,y=(e.clientY-rect.top)*HEIGHT/rect.height;
  let index=balls.length-1;while(index>=0&&!hitBody(balls[index],x,y,mode))index--;
  removePlanet(index);
});
document.addEventListener('keydown',e=>{
  const target=e.target;
  if(document.querySelector('dialog[open]')||(target&&target.isContentEditable)||['INPUT','TEXTAREA','SELECT'].includes((target&&target.tagName)))return;
  if((target&&target.tagName)==='BUTTON'&&[' ','Enter'].includes(e.key))return;
  if(['m','M'].includes(e.key)){e.preventDefault();if(!e.repeat)$('mode-dialog').showModal();return;}
  if(classicActive){
    const direction=e.key.slice(5).toLowerCase();
    if(e.key.startsWith('Arrow')&&classicDirections.includes(direction)){e.preventDefault();if(!e.repeat)classicUI.move(direction);}
    else if(e.key==='Escape'){e.preventDefault();if(!e.repeat)classicUI.menu();}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)classicUI.confirm();}
    return;
  }
  if(['s','S'].includes(e.key)){e.preventDefault();if(!e.repeat)useShake();return;}
  if(['b','B','Escape'].includes(e.key)){e.preventDefault();if(!e.repeat&&(e.key!=='Escape'||bombMode))toggleBomb();return;}
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter'].includes(e.key))return;
  e.preventDefault();
  if(bombMode){if(e.key.startsWith('Arrow'))selectBombTarget(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);else if(!e.repeat)removePlanet(bombTarget);return;}
  if(e.key==='ArrowLeft')aim=Math.max(35,aim-18);else if(e.key==='ArrowRight')aim=Math.min(WIDTH-35,aim+18);else if(!e.repeat&&(e.key===' '||e.key==='Enter'))requestDrop();
});
$('shake').onclick=()=>{useShake();canvas.focus({preventScroll:true});};
$('mode-picker').onclick=()=>$('mode-dialog').showModal();
document.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{if(switchMode(button.dataset.mode)){if(classicActive)classicUI.select(false);$('mode-dialog').close();}});
$('close-mode').onclick=()=>$('mode-dialog').close();
$('bomb').onclick=()=>{toggleBomb();canvas.focus({preventScroll:true});};
$('pause').onclick=()=>{togglePause();canvas.focus({preventScroll:true});};$('resume').onclick=()=>{ended?reset():togglePause();canvas.focus({preventScroll:true});};
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))classicActive?classicUI.focus():canvas.focus({preventScroll:true});}));
window.addEventListener('focus',wakeFrames);
function openRestart(){
  $('reset-title').textContent=classicActive?'重新开始 2048？':'开启新的宇宙？';
  $('reset-copy').textContent=classicActive?'当前棋盘和分数会清空，最高分会保留。':'本次星光会重新计算，个人最佳会保留。';
  $('confirm-reset').textContent=classicActive?'重新开始':'重新出发';
  $('restart-dialog').showModal();
}
$('restart').onclick=openRestart;$('cancel-reset').onclick=()=>$('restart-dialog').close();$('confirm-reset').onclick=()=>{$('restart-dialog').close();classicActive?classicUI.reset():reset();};
$('help').onclick=()=>$('help-dialog').showModal();document.querySelectorAll('#help-dialog .close').forEach(b=>b.onclick=()=>$('help-dialog').close());
$('sound').onclick=()=>{sound=!sound;soundButton();try{localStorage.setItem('planet-sound',sound?'on':'off');}catch(error){}if(sound)beep('start');else audioContext&&audioContext.suspend().catch(()=>{});};
document.addEventListener('pointerdown',unlockAudio,{capture:true});
document.addEventListener('keydown',unlockAudio,{capture:true});
$('fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
    else $('status').textContent='已铺满页面；此浏览器不支持隐藏地址栏';
  }catch(error){$('status').textContent='已铺满页面，浏览器暂未允许系统全屏';}
};
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'退出全屏':'全屏';});
window.addEventListener('pagehide',()=>{saveGame();stopFrames();});
window.addEventListener('pageshow',wakeFrames);
setInterval(()=>{if(!classicActive&&!paused&&!ended&&!document.hidden)saveGame();},1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(!classicActive&&!paused&&!ended)togglePause();saveGame();stopFrames();audioContext&&audioContext.suspend().catch(()=>{});}else wakeFrames();});
if(document.modelContext&&document.modelContext.registerTool){try{Promise.resolve(document.modelContext.registerTool({name:'drop_planet',description:'在当前游戏横坐标 0 到 480 的位置投放一颗星球。',inputSchema:{type:'object',properties:{x:{type:'number',minimum:0,maximum:480}},required:['x'],additionalProperties:false},annotations:{readOnlyHint:false},execute(input){if(!input||typeof input.x!=='number'||!Number.isFinite(input.x)||input.x<0||input.x>480)throw new Error('x 必须在 0 到 480 之间');const dropped=drop(input.x);return {dropped,score,planetCount:balls.length};}})).catch(()=>{});}catch(error){}}
if(restoreGame()&&!['double','fruit','ocean','plant'].includes(mode)){grantBombGift();grantShakeGift();refillBombs();}buildCollection();soundButton();update();wakeFrames();
