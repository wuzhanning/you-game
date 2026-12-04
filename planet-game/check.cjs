const assert = require('node:assert/strict');
const {baseMode,isGlyphMode,maxLevel,glyphShapes,setGlyphShape,bodyBounds,hitBody,contact,bodySpec,bodyRadius,shakeBodies,PLANETS,makePlanet,advance,WIDTH,HEIGHT}=require('./dist/physics.js');
let balls=[makePlanet(0,100,400),makePlanet(0,130,400)],merges=[];
advance(balls,b=>merges.push(b.level));assert.equal(balls.length,1);assert.deepEqual(merges,[1]);
balls=[makePlanet(0,100,400),makePlanet(1,132,400)];advance(balls,()=>assert.fail('different planets cannot merge'));assert.equal(balls.length,2);
balls=[makePlanet(10,160,450),makePlanet(10,310,450)];advance(balls,()=>assert.fail('black hole is final planet'));assert.equal(balls.length,2);
balls=[makePlanet(0,-90,HEIGHT+20),makePlanet(2,WIDTH+60,250)];
for(let i=0;i<1200;i++)advance(balls,()=>{});
for(const b of balls){const r=PLANETS[b.level].r;assert(Number.isFinite(b.x)&&Number.isFinite(b.y));assert(b.x>=r&&b.x<=WIDTH-r);assert(b.y<=HEIGHT-r);}
balls=Array.from({length:30},(_,i)=>makePlanet(i%4,40+(i*71)%400,150-Math.floor(i/6)*60));
for(let i=0;i<1800;i++)advance(balls,b=>assert(b.level<PLANETS.length));
for(const b of balls)assert(Number.isFinite(b.x)&&Number.isFinite(b.y));
console.log('PASS: equal merge, unequal collision, final planet, boundaries, dense-board stability');

// Exercise the actual gamepad polling code with synthetic controller snapshots.
const vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/dist/game.js','utf8');
const pad={index:0,id:'test controller',connected:true,mapping:'standard',axes:[0],buttons:Array.from({length:16},()=>({pressed:false}))};
let pads=[pad],focused=true,drops=0,restarts=0,message={textContent:''};
const state={classicActive:false,navigator:{getGamepads:()=>pads},document:{hidden:false,hasFocus:()=>focused,querySelector:()=>null},$:()=>message,PLANETS,WIDTH,level:0,aim:240,paused:false,ended:false,bombMode:false};
state.drop=()=>drops++;state.requestDrop=state.drop;
state.togglePause=()=>{if(!state.ended)state.paused=!state.paused;};
state.reset=()=>{restarts++;state.paused=false;state.ended=false;};
state.mode='planet';state.shakes=3;state.mergeCount=0;state.shakeTicks=0;state.kind=l=>bodySpec(l,state.mode);
state.baseMode=baseMode;state.bodyBounds=bodyBounds;
vm.createContext(state);
vm.runInContext(source.slice(source.indexOf('const STICK_DEADZONE='),source.indexOf("window.addEventListener('blur'")),state);
const poll=(ms=16)=>state.pollGamepad(ms);
const button=(i,on)=>{pad.buttons[i].pressed=on;poll();};
pad.buttons[0].pressed=true;poll();assert.equal(drops,0,'initial held button ignored');
button(0,false);button(0,true);poll();assert.equal(drops,1,'held button cannot repeat');
button(0,false);button(0,true);assert.equal(drops,2,'release rearms button');button(0,false);
pad.axes[0]=.15;poll();assert.equal(state.aim,240,'deadzone prevents drift');
pad.axes[0]=1;poll(100);assert.equal(state.aim,270);pad.axes[0]=0;
button(14,true);assert(state.aim<270);button(14,false);
button(9,true);assert(state.paused);poll();assert(state.paused,'pause cannot repeat');button(9,false);
button(0,true);assert(!state.paused);assert.equal(drops,2,'resume does not also drop');button(0,false);
focused=false;button(0,true);focused=true;poll();assert.equal(drops,2,'no deferred press after refocus');button(0,false);
pads=[];poll();assert(state.paused,'disconnect pauses');pads=[pad];pad.buttons[0].pressed=true;poll();assert(state.paused,'reconnection does not resume');button(0,false);button(0,true);assert(!state.paused);button(0,false);
state.ended=true;button(0,true);assert.equal(restarts,1);assert.equal(drops,2);button(0,false);
pad.mapping='';poll();assert.match(message.textContent,/未识别/);button(0,true);assert.equal(drops,2);
state.navigator.getGamepads=()=>{throw new Error('blocked API');};poll();
console.log('PASS: gamepad movement, deadzone, button edges, pause, focus, disconnect, reconnect, replay, unsupported API');

const storage=new Map(),ui={};
const savedState={maxLevel,bombs:2,bombMode:false,score:60,best:90,balls:[makePlanet(2,160,400)],level:1,nextLevel:0,aim:160,cooldown:12,overTicks:0,ended:false,paused:false,discovered:new Set([0,1,2]),PLANETS,WIDTH,
  localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null},
  $:id=>ui[id]??=( {textContent:'',style:{}} ),setOverlay:()=>{}};
savedState.bombRefill20261105=false;savedState.shakeGiftClaimed=false;savedState.bombGiftClaimed=false;savedState.mode='planet';savedState.shakes=3;savedState.mergeCount=0;savedState.shakeTicks=0;savedState.kind=l=>bodySpec(l,savedState.mode);
savedState.baseMode=baseMode;savedState.bodyBounds=bodyBounds;
vm.createContext(savedState);
vm.runInContext(source.slice(source.indexOf('function saveGame('),source.indexOf('function merged(')),savedState);
savedState.saveGame();savedState.score=0;savedState.balls=[];savedState.restoreGame();
assert.equal(savedState.score,60);assert.equal(savedState.best,90);assert.equal(savedState.balls[0].level,2);assert(savedState.paused,'resume is opt-in');
savedState.ended=true;savedState.saveGame();savedState.ended=false;savedState.restoreGame();assert(savedState.ended,'completed round survives reload');
const validSave=storage.get('planet-save');storage.set('planet-save','{bad');savedState.restoreGame();assert.match(ui['save-status'].textContent,/无法读取/);
const badSave=JSON.parse(validSave);badSave.balls[0].level=99;storage.set('planet-save',JSON.stringify(badSave));savedState.restoreGame();assert.equal(savedState.balls[0].level,2,'invalid save does not overwrite state');
savedState.localStorage.setItem=()=>{throw new Error('quota');};savedState.saveGame();assert.match(ui['save-status'].textContent,/无法保存/);
let notes=0,resumes=0;
const audio={sound:true,audioContext:{state:'running',currentTime:0,destination:{},resume:()=>{resumes++;return Promise.resolve();},createOscillator:()=>({frequency:{setValueAtTime(){}},connect(){},start(){notes++;},stop(){},disconnect(){}}),createGain:()=>({gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}})},$:()=>({textContent:''}),window:{}};
vm.createContext(audio);vm.runInContext(source.slice(source.indexOf('function unlockAudio('),source.indexOf('function saveGame(')),audio);
audio.beep('drop');assert.equal(notes,2);audio.beep('merge',2);assert.equal(notes,5);audio.beep('end');assert.equal(notes,8);audio.sound=false;audio.beep('drop');assert.equal(notes,8);audio.sound=true;audio.audioContext.state='suspended';audio.beep('drop');assert.equal(resumes,1);assert.equal(notes,8,'wait for user gesture to unlock audio');
console.log('PASS: saved round restoration, ended round, corrupt storage, quota error, sound patterns and mute');

(async()=>{
  const fullUI={fullscreen:{},status:{}},full={document:{fullscreenElement:null,documentElement:{requestFullscreen:async()=>{full.document.fullscreenElement={};}},exitFullscreen:async()=>{full.document.fullscreenElement=null;}},$:id=>fullUI[id]};
  vm.createContext(full);vm.runInContext(source.slice(source.indexOf("$('fullscreen').onclick="),source.indexOf("document.addEventListener('fullscreenchange'")),full);
  await fullUI.fullscreen.onclick();assert(full.document.fullscreenElement);
  await fullUI.fullscreen.onclick();assert.equal(full.document.fullscreenElement,null);
  full.document.documentElement.requestFullscreen=undefined;await fullUI.fullscreen.onclick();assert.match(fullUI.status.textContent,/不支持/);
  full.document.documentElement.requestFullscreen=async()=>{throw new Error('denied');};await fullUI.fullscreen.onclick();assert.match(fullUI.status.textContent,/未允许/);
  console.log('PASS: fullscreen entry, exit, unsupported and rejected requests');
})().catch(error=>{console.error(error);process.exitCode=1;});

for(const [from,to] of [[8,9],[9,10]]){
  const pair=[makePlanet(from,170,400),makePlanet(from,300,400)];let result;
  advance(pair,b=>result=b.level);assert.equal(result,to);assert.equal(pair.length,1);
}
const bombUI={};let bombSaves=0;
const bombState={maxLevel,classicActive:false,bombs:0,bombMode:false,bombTarget:0,balls:[makePlanet(0,100,350),makePlanet(4,240,450)],score:0,best:0,discovered:new Set([0]),particles:[],paused:false,ended:false,overTicks:70,level:0,nextLevel:0,aim:240,cooldown:0,PLANETS,WIDTH,
  document:{querySelector:()=>null},$:id=>bombUI[id]??={textContent:'',style:{},setAttribute(){}},beep(){},update(){},saveGame(){bombSaves++;}};
bombState.bombRefill20261105=false;bombState.shakeGiftClaimed=false;bombState.bombGiftClaimed=false;bombState.mode='planet';bombState.shakes=3;bombState.mergeCount=0;bombState.shakeTicks=0;bombState.kind=l=>bodySpec(l,bombState.mode);
bombState.baseMode=baseMode;bombState.bodyBounds=bodyBounds;
vm.createContext(bombState);
vm.runInContext(source.slice(source.indexOf('function merged('),source.indexOf('// Render each planet once;')),bombState);
bombState.toggleBomb();assert(!bombState.bombMode,'no free bombs');
bombState.merged(makePlanet(7,100,300));bombState.merged(makePlanet(7,150,300));assert.equal(bombState.bombs,2,'every Jupiter earns one bomb');
bombState.merged(makePlanet(8,150,300));assert.equal(bombState.bombs,2,'other merges earn no bomb');
bombState.toggleBomb();assert(bombState.bombMode);assert.equal(bombState.drop(),false,'no drops while targeting');
assert.equal(bombState.removePlanet(-1),false);assert.equal(bombState.bombs,2,'empty hit does not consume');
bombState.selectBombTarget(1);assert.equal(bombState.bombTarget,1);
const previousScore=bombState.score;
assert(bombState.removePlanet(1));assert.equal(bombState.balls.length,1);assert.equal(bombState.balls[0].level,0);assert.equal(bombState.bombs,1);assert.equal(bombState.score,previousScore);assert.equal(bombState.overTicks,0);assert(!bombState.bombMode);
assert.equal(bombState.removePlanet(0),false,'confirmation cannot consume twice');
bombState.toggleBomb();bombState.toggleBomb();assert.equal(bombState.bombs,1,'cancel is free');
bombState.paused=true;bombState.toggleBomb();assert(!bombState.bombMode);bombState.paused=false;
bombState.reset();assert.equal(bombState.bombs,0);assert(!bombState.bombMode);assert(bombSaves>0);
// The save schema is additive: old version-1 saves default to zero bombs.
savedState.localStorage.setItem=(k,v)=>storage.set(k,v);
const legacy=JSON.parse(validSave);delete legacy.bombs;storage.set('planet-save',JSON.stringify(legacy));savedState.restoreGame();assert.equal(savedState.bombs,0);
savedState.bombs=3;savedState.saveGame();savedState.bombs=0;savedState.restoreGame();assert.equal(savedState.bombs,3);
const invalidBombs=JSON.parse(storage.get('planet-save'));invalidBombs.bombs=-1;storage.set('planet-save',JSON.stringify(invalidBombs));savedState.restoreGame();assert.equal(savedState.bombs,3);
// Feed the real bomb actions through the same controller polling loop.
state.navigator.getGamepads=()=>[pad];pad.mapping='standard';pad.buttons.forEach(b=>b.pressed=false);state.paused=false;state.ended=false;state.bombMode=false;let bombActions=0;
state.toggleBomb=()=>{state.bombMode=!state.bombMode;};state.selectBombTarget=()=>{};state.bombTarget=0;state.removePlanet=()=>{bombActions++;state.bombMode=false;};
poll();button(1,true);assert(state.bombMode);button(1,false);button(0,true);poll();assert.equal(bombActions,1);button(0,false);
console.log('PASS: advanced merges, Jupiter rewards, exact-target removal, cancellation, gamepad confirmation, bomb persistence and old saves');
for(const letterMode of ['letter','letter-glyph']){
  bombState.mode=letterMode;bombState.bombs=100;
  bombState.merged(makePlanet(3,120,400));bombState.merged(makePlanet(3,160,400));
  assert.equal(bombState.bombs,102,'each D earns exactly one bomb in '+letterMode);
  for(const level of [0,1,2,4,7,25])bombState.merged(makePlanet(level,120,400));
  assert.equal(bombState.bombs,102,'other letters no longer earn bombs');
}
bombState.mode='planet';
console.log('PASS: repeated D rewards in both letter modes; other letters give no bombs');


let renders=0,physicsSteps=0,rafCalls=0,polls=0;
const scheduler={classicActive:false,pendingDrop:null,flushDrop(){},padKey:null,document:{hidden:false,querySelector:()=>null},paused:true,ended:false,bombMode:false,bombTarget:0,aim:240,balls:[],particles:[],cooldown:0,overTicks:0,PLANETS,LIMIT:94,
  requestAnimationFrame:()=>++rafCalls,cancelAnimationFrame(){},setTimeout:()=>1,clearTimeout(){},pollGamepad:()=>polls++,draw:()=>renders++,advance:()=>physicsSteps++,merged(){},updateBomb(){},beep(){},saveGame(){},setOverlay(){}};
scheduler.mode='planet';scheduler.shakes=3;scheduler.mergeCount=0;scheduler.shakeTicks=0;scheduler.kind=l=>bodySpec(l,scheduler.mode);
scheduler.baseMode=baseMode;scheduler.bodyBounds=bodyBounds;
vm.createContext(scheduler);vm.runInContext(source.slice(source.indexOf('let previous=0,accumulator=0'),source.indexOf('function pointerX(')),scheduler);
scheduler.frame(1000);scheduler.frame(1100);scheduler.frame(1200);assert.equal(renders,1,'paused board draws once');assert.equal(physicsSteps,0);
scheduler.document.hidden=true;const beforePolls=polls,beforeRAF=rafCalls;scheduler.frame(1300);assert.equal(polls,beforePolls);assert.equal(rafCalls,beforeRAF,'hidden page schedules no frame');
scheduler.document.hidden=false;scheduler.paused=false;scheduler.frame(2000);const first=renders;
scheduler.frame(2008);scheduler.frame(2016);scheduler.frame(2024);assert.equal(renders,first,'high refresh display does not oversample');scheduler.frame(2034);assert.equal(renders,first+1);assert.equal(physicsSteps,2,'60Hz physics retained');
scheduler.paused=true;scheduler.frame(2200);const pausedRenders=renders;scheduler.frame(2300);assert.equal(renders,pausedRenders);scheduler.bombTarget=1;scheduler.frame(2400);assert.equal(renders,pausedRenders+1,'changed selection repaints');
console.log('PASS: paused redraw suppression, hidden suspension, 30fps rendering and 60Hz physics');

for(const n of [0,1,2,10,11,30,100]){
  const pair=[makePlanet(n,190,350),makePlanet(n,210,350)];
  advance(pair,()=>{},'number');assert.equal(pair.length,1);assert.equal(pair[0].level,n+1);
  assert(bodyRadius(n,'number')<=104);
}
const unequal=[makePlanet(0,190,350),makePlanet(1,200,350)];advance(unequal,()=>assert.fail('unlike numbers merged'),'number');assert.equal(unequal.length,2);
const shaken=[makePlanet(0,25,500),makePlanet(1,430,500)];shaken.forEach(b=>b.age=999);
for(let t=48;t>0;t--){shakeBodies(shaken,t);advance(shaken,()=>{},'number');}
assert(shaken.some(b=>Math.abs(b.vx)>.01||Math.abs(b.vy)>.01));assert(shaken.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.y)&&b.x>=bodyRadius(b.level,'number')&&b.x<=WIDTH-bodyRadius(b.level,'number')));
let shakesUsed=0;state.useShake=()=>{shakesUsed++;};button(2,true);poll();button(2,false);assert.equal(shakesUsed,1,'holding X consumes only once');
let animations=0;
bombState.window={matchMedia:()=>({matches:false})};bombState.canvas={parentElement:{animate:()=>animations++}};bombState.makePlanet=makePlanet;
bombState.reset();assert.equal(bombState.shakes,3);assert.equal(bombState.useShake(),false,'empty board does not consume');
bombState.balls=[makePlanet(0,120,400)];assert(bombState.useShake());assert.equal(bombState.shakes,2);assert.equal(bombState.shakeTicks,48);assert.equal(animations,1);assert.equal(bombState.useShake(),false,'no overlapping shakes');
bombState.shakeTicks=0;bombState.bombMode=true;assert.equal(bombState.useShake(),false);bombState.bombMode=false;
bombState.paused=true;assert.equal(bombState.useShake(),false);bombState.paused=false;
for(let i=0;i<5;i++)bombState.merged(makePlanet(1,120,400));assert.equal(bombState.shakes,3);assert.equal(bombState.mergeCount,0);
const modeStorage=new Map();bombState.localStorage={getItem:k=>modeStorage.get(k)||null,setItem:(k,v)=>modeStorage.set(k,v)};bombState.planetSprites=new Map();bombState.lastDrawKey='';bombState.buildCollection=()=>{};bombState.wakeFrames=()=>{};
vm.runInContext(source.slice(source.indexOf('function saveGame('),source.indexOf('function merged(')),bombState);
bombState.bombRefill20261105=true;bombState.score=100;bombState.best=150;bombState.bombs=2;bombState.shakes=4;
assert(bombState.switchMode('number'));assert.equal(bombState.score,0);assert.equal(bombState.best,0);assert.equal(bombState.shakes,3);assert.equal(bombState.balls.length,0);
assert(bombState.drop());assert.equal(bombState.balls[0].level,0);assert.equal(bombState.level,0);assert([0,1,2].includes(bombState.nextLevel));
bombState.score=200;bombState.best=220;bombState.shakes=1;bombState.balls=[makePlanet(12,200,400)];
assert(bombState.switchMode('planet'));assert.equal(bombState.score,100);assert.equal(bombState.best,150);assert.equal(bombState.bombs,2);assert.equal(bombState.shakes,4);
assert(bombState.switchMode('number'));assert.equal(bombState.score,200);assert.equal(bombState.balls[0].level,12);assert.equal(bombState.best,220);assert.equal(bombState.shakes,1);
bombState.localStorage.setItem=()=>{throw new Error('quota');};assert.equal(bombState.switchMode('planet'),false);assert.equal(bombState.mode,'number','cannot lose unsaved round on switch');
assert.equal(bombState.switchMode('invalid'),false);assert.equal(bombState.mode,'number');
console.log('PASS: numeric chain beyond 10, shake impulses and bounds, item earning, gamepad X, separate mode saves and failed-save protection');

// Execute both scripts against a minimal DOM to catch startup/integration errors.
const html=fs.readFileSync(__dirname+'/dist/index.html','utf8');
const fakeCanvas=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(target,key)=>target[key]??(()=>{})});
function element(tag='div'){
  const el={tagName:tag.toUpperCase(),width:112,height:112,children:[],style:{},dataset:{},textContent:'',hidden:false,
    getContext:()=>fakeCanvas,setAttribute(){},removeAttribute(){},addEventListener(){},focus(){},append(child){this.children.push(child);},replaceChildren(){this.children=[];},
    querySelector(selector){return this.parts[selector]??=(element(selector));},parts:{},close(){this.open=false;},showModal(){this.open=true;}};
  Object.defineProperty(el,'textContent',{get(){return this.text||'';},set(value){this.text=value;this.children=[];}});
  return el;
}
const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],element()]));
nodes.game.parentElement=element();
const browserStorage=new Map([['planet-sound','off']]);
const app={console,URLSearchParams,location:{search:''},document:{body:{classList:{toggle(){}}},getElementById:id=>nodes[id]||null,createElement:element,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},hidden:false,hasFocus:()=>true},window:{addEventListener(){}},navigator:{},localStorage:{getItem:k=>browserStorage.get(k)||null,setItem:(k,v)=>browserStorage.set(k,v)},requestAnimationFrame:()=>1,cancelAnimationFrame(){},setInterval(){},setTimeout:()=>1,clearTimeout(){}};
vm.createContext(app);vm.runInContext(fs.readFileSync(__dirname+'/dist/physics.js','utf8'),app);vm.runInContext(source,app);
assert.match(nodes['mode-picker'].textContent,/星球/);assert.equal(nodes['planet-list'].children.length,11);
vm.runInContext("switchMode('number'); balls=[makePlanet(0,100,400),makePlanet(0,120,400)];advance(balls,merged,mode);draw();",app);
assert.match(nodes['mode-picker'].textContent,/数字/);assert.equal(vm.runInContext('balls[0].level',app),1);assert.match(nodes.status.textContent,/合成了1/);
vm.runInContext("useShake();shakeBodies(balls,shakeTicks);switchMode('planet');switchMode('number');draw();",app);
assert.equal(vm.runInContext('balls[0].level',app),1);assert.equal(vm.runInContext('shakes',app),2);assert.equal(vm.runInContext('shakeTicks',app),48);
console.log('PASS: complete app startup, numeric rendering, real merge callbacks and mode round-trip');

// Every requested fruit pair merges once, and watermelons remain the final fruit.
const fruitNames=['蓝莓','樱桃','草莓','猕猴桃','苹果','香蕉','哈密瓜','菠萝','大西瓜'];
assert.equal(maxLevel('fruit'),8);
for(let l=0;l<9;l++){
  assert.equal(bodySpec(l,'fruit').name,fruitNames[l]);
  if(l)assert(bodyRadius(l,'fruit')>bodyRadius(l-1,'fruit'));
  const pair=[makePlanet(l,190,400),makePlanet(l,210,400)];let mergedLevel=-1;
  advance(pair,b=>mergedLevel=b.level,'fruit');
  assert.equal(pair.length,l===8?2:1);assert.equal(mergedLevel,l===8?-1:l+1);
}
const unlikeFruit=[makePlanet(0,190,400),makePlanet(1,210,400)];
advance(unlikeFruit,()=>assert.fail('different fruits cannot merge'),'fruit');
vm.runInContext("switchMode('fruit');balls=[makePlanet(0,190,400),makePlanet(0,210,400)];advance(balls,merged,mode);draw();saveGame();",app);
assert.equal(nodes['planet-list'].children.length,9);assert.match(nodes['mode-picker'].textContent,/水果/);
assert.equal(nodes['goal-title'].textContent,'合成大西瓜');
assert.deepEqual(nodes['planet-list'].children.map(item=>item.querySelector('span').textContent),fruitNames);
vm.runInContext("switchMode('planet');switchMode('fruit');draw();",app);
assert.equal(vm.runInContext('balls[0].level',app),1);assert.equal(vm.runInContext('score',app),10);
assert.equal(vm.runInContext('bombs',app),0,'fruit saves receive no legacy bomb refills');
vm.runInContext("switchMode('number');",app);
console.log('PASS: all nine fruits, eight exact merges, increasing sizes, watermelon cap, rendering and independent saves');

const oceanNames=['虾','海星','螃蟹','海龟','小鱼','河豚','海狮','海豚','虎鲸','蓝鲸'];
assert.equal(maxLevel('ocean'),9);
for(let l=0;l<10;l++){
  assert.equal(bodySpec(l,'ocean').name,oceanNames[l]);
  if(l)assert(bodyRadius(l,'ocean')>bodyRadius(l-1,'ocean'));
  const pair=[makePlanet(l,190,400),makePlanet(l,210,400)];let result=-1;
  advance(pair,b=>result=b.level,'ocean');assert.equal(result,l===9?-1:l+1);assert.equal(pair.length,l===9?2:1);
}
const differentAnimals=[makePlanet(0,190,400),makePlanet(1,210,400)];
advance(differentAnimals,()=>assert.fail('different animals merged'),'ocean');
vm.runInContext("switchMode('ocean');balls=[makePlanet(0,190,400),makePlanet(0,210,400)];advance(balls,merged,mode);draw();saveGame();",app);
assert.deepEqual(nodes['planet-list'].children.map(item=>item.querySelector('span').textContent),oceanNames);
assert.equal(nodes['goal-title'].textContent,'合成蓝鲸');
vm.runInContext("switchMode('fruit');switchMode('ocean');draw();",app);
assert.equal(vm.runInContext('balls[0].level',app),1);assert.equal(vm.runInContext('score',app),10);
assert.equal(vm.runInContext('bombs',app),0);
vm.runInContext("switchMode('number');",app);
console.log('PASS: ocean chain, blue whale cap, unequal collisions, sprites, collection and independent save');

const plantNames=['种子','嫩芽','小草','三叶草','蕨类','向日葵','仙人掌','灌木','小树','大树'];
assert.equal(maxLevel('plant'),9);
for(let l=0;l<10;l++){
  assert.equal(bodySpec(l,'plant').name,plantNames[l]);
  if(l)assert(bodyRadius(l,'plant')>bodyRadius(l-1,'plant'));
  const pair=[makePlanet(l,190,400),makePlanet(l,210,400)];let result=-1;
  advance(pair,b=>result=b.level,'plant');assert.equal(result,l===9?-1:l+1);assert.equal(pair.length,l===9?2:1);
}
const differentPlants=[makePlanet(0,190,400),makePlanet(1,210,400)];
advance(differentPlants,()=>assert.fail('different plants merged'),'plant');
vm.runInContext("switchMode('plant');balls=[makePlanet(0,190,400),makePlanet(0,210,400)];advance(balls,merged,mode);draw();saveGame();",app);
assert.deepEqual(nodes['planet-list'].children.map(item=>item.querySelector('span').textContent),plantNames);
assert.equal(nodes['goal-title'].textContent,'合成大树');
vm.runInContext("switchMode('fruit');switchMode('plant');draw();",app);
assert.equal(vm.runInContext('balls[0].level',app),1);assert.equal(vm.runInContext('score',app),10);
assert.equal(vm.runInContext('bombs',app),0);
vm.runInContext("switchMode('number');",app);
console.log('PASS: plant chain, big tree cap, unequal collisions, sprites, collection and independent save');

// The same collision engine drives the new mode, with independent labels and saves.
assert.match(html,/data-mode="double">倍增数字球/);
vm.runInContext(`switchMode('double');drop();cooldown=0;drop();
  balls.forEach(b=>{b.x=240;b.y=450;});advance(balls,merged,mode);draw();`,app);
assert.equal(vm.runInContext('kind(balls[0].level).name',app),'2');
for(const [level,result] of [[1,'4'],[2,'8'],[11,'4096']]){
  const pair=[makePlanet(level,190,350),makePlanet(level,210,350)];
  advance(pair,()=>{},'double');
  assert.equal(pair.length,1);
  assert.equal(bodySpec(pair[0].level,'double').name,result);
}
const cap=maxLevel('double');
const cappedPair=[makePlanet(cap,190,350),makePlanet(cap,210,350)];
advance(cappedPair,()=>assert.fail('merged past safe integer limit'),'double');
const doublingSave=JSON.parse(browserStorage.get('double-save'));
assert.equal(doublingSave.bombs,0);
vm.runInContext("switchMode('number');switchMode('double');",app);
assert.match(nodes['mode-picker'].textContent,/倍增数字球/);
assert.match(nodes.found.textContent,/最大数字 2/);
const doubleCollection=nodes['planet-list'].children;
assert.equal(doubleCollection.length,18);
assert.deepEqual(doubleCollection.slice(10).map(item=>item.querySelector('span').textContent),
  ['1024','2048','4096','8192','16K','32K','64K','128K']);
assert.equal(new Set(doubleCollection.map((_,level)=>bodySpec(level,'double').color)).size,18);
assert.equal(vm.runInContext('score',app),doublingSave.score);
assert.equal(vm.runInContext('bombs',app),0,'historical gifts do not apply to new mode');
vm.runInContext("switchMode('number');",app);
console.log('PASS: double-number drops, chain, safe maximum and independent saves');


// Verify the actual shared drop path samples all three levels and consumes its preview.
const randomDrops=vm.runInContext(`(()=>{
  const originalRandom=Math.random;
  try{
    mode='number';reset(false);
    const results=[];
    for(const sample of [0,.5,.999999]){
      Math.random=()=>sample;cooldown=0;
      const preview=nextLevel;drop();
      results.push([nextLevel,level===preview]);
    }
    return JSON.stringify(results);
  }finally{Math.random=originalRandom;}
})()`,app);
assert.deepEqual(JSON.parse(randomDrops),[[0,true],[1,true],[2,true]]);
console.log('PASS: numeric random 0/1/2 generation and next-preview consumption');

// A/X presses between rendered frames must still be sampled.
const quickPad={index:0,id:'quick-pad',connected:true,mapping:'standard',axes:[0],buttons:Array.from({length:16},()=>({pressed:false}))};
let quickDrops=0,quickShakes=0;
scheduler.WIDTH=WIDTH;scheduler.navigator={getGamepads:()=>[quickPad]};scheduler.document.hasFocus=()=>true;scheduler.$=()=>({textContent:''});scheduler.kind=l=>bodySpec(l,'planet');scheduler.level=0;
scheduler.requestDrop=()=>quickDrops++;scheduler.useShake=()=>quickShakes++;scheduler.togglePause=()=>{scheduler.paused=!scheduler.paused;};
vm.runInContext(source.slice(source.indexOf('const STICK_DEADZONE='),source.indexOf("window.addEventListener('blur'")),scheduler);
scheduler.paused=false;scheduler.frame(3000);const renderedBeforeTap=renders;
quickPad.buttons[0].pressed=true;scheduler.frame(3010);quickPad.buttons[0].pressed=false;scheduler.frame(3020);
quickPad.buttons[2].pressed=true;scheduler.frame(3025);quickPad.buttons[2].pressed=false;scheduler.frame(3030);
assert.equal(quickDrops,1);assert.equal(quickShakes,1);assert.equal(renders,renderedBeforeTap,'input does not force extra painting');
scheduler.paused=true;scheduler.frame(3100);quickPad.buttons[0].pressed=true;scheduler.frame(3110);assert(!scheduler.paused,'short A resumes paused game');scheduler.frame(3200);assert.equal(quickDrops,1,'holding resume cannot drop');
const buffered=JSON.parse(vm.runInContext(`JSON.stringify((()=>{
  reset(false);requestDrop(100);
  requestDrop(200);requestDrop(250);
  const before=balls.length;cooldown=0;flushDrop();flushDrop();
  const after=balls.length,x=balls[1].x;
  requestDrop(300);togglePause();togglePause();cooldown=0;flushDrop();
  return {before,after,x,afterPause:balls.length,pending:pendingDrop};
})())`,app));
assert.deepEqual(buffered,{before:1,after:2,x:250,afterPause:2,pending:null});
console.log('PASS: short A/X taps between paints, paused short taps, single buffered drop and pause cancellation');

const gift=JSON.parse(vm.runInContext(`JSON.stringify((()=>{
  saveGame();const before=JSON.parse(localStorage.getItem(mode+'-save'));
  const granted=grantBombGift();const after=JSON.parse(localStorage.getItem(mode+'-save'));
  restoreGame();const duplicate=grantBombGift();
  return {before,after,granted,duplicate};
})())`,app));
assert(gift.granted);assert.equal(gift.after.bombs,gift.before.bombs+100);assert.equal(gift.duplicate,false);
const giftBefore={...gift.before},giftAfter={...gift.after};delete giftBefore.bombs;delete giftBefore.bombGiftClaimed;delete giftAfter.bombs;delete giftAfter.bombGiftClaimed;
assert.deepEqual(giftAfter,giftBefore,'gift preserves every other saved field');
console.log('PASS: one-time 100-bomb gift preserves score, board, items and round state');

const shakeGift=JSON.parse(vm.runInContext(`JSON.stringify((()=>{
  saveGame();const before=JSON.parse(localStorage.getItem(mode+'-save'));
  const granted=grantShakeGift();const after=JSON.parse(localStorage.getItem(mode+'-save'));
  restoreGame();const duplicate=grantShakeGift();return {before,after,granted,duplicate};
})())`,app));
assert(shakeGift.granted);assert.equal(shakeGift.after.shakes,shakeGift.before.shakes+1000);assert.equal(shakeGift.duplicate,false);
const shakeBefore={...shakeGift.before},shakeAfter={...shakeGift.after};delete shakeBefore.shakes;delete shakeBefore.shakeGiftClaimed;delete shakeAfter.shakes;delete shakeAfter.shakeGiftClaimed;
assert.deepEqual(shakeAfter,shakeBefore,'shake gift preserves all other progress');
console.log('PASS: one-time 1000-shake gift and unchanged progress');

for(let l=0;l<25;l++){
  const pair=[makePlanet(l,190,350),makePlanet(l,210,350)];advance(pair,()=>{},'letter');
  assert.equal(pair.length,1);assert.equal(bodySpec(pair[0].level,'letter').name,String.fromCharCode(66+l));
}
const lastLetters=[makePlanet(25,170,400),makePlanet(25,300,400)];advance(lastLetters,()=>assert.fail('Z must remain Z'),'letter');assert.equal(lastLetters.length,2);
const differentLetters=[makePlanet(0,100,400),makePlanet(1,110,400)];advance(differentLetters,()=>assert.fail('different letters merged'),'letter');assert.equal(differentLetters.length,2);
vm.runInContext("switchMode('letter');balls=[makePlanet(0,150,350),makePlanet(0,170,350)];advance(balls,merged,mode);draw();saveGame();",app);
assert.equal(nodes['planet-list'].children.length,26);assert.match(nodes['mode-picker'].textContent,/字母/);assert.equal(vm.runInContext('kind(balls[0].level).name',app),'B');
vm.runInContext("switchMode('number');switchMode('letter');draw();",app);
assert.equal(vm.runInContext('balls[0].level',app),1);assert.equal(vm.runInContext('score',app),10);assert(vm.runInContext('paused',app));
const letterSaved=JSON.parse(browserStorage.get('letter-save'));assert.equal(letterSaved.balls[0].level,1);
console.log('PASS: all A–Z merges, Z limit, different letters, letter rendering and independent save');

const ringPixels=new Uint8ClampedArray(32*32*4),dotPixels=new Uint8ClampedArray(32*32*4);
for(let y=5;y<=26;y++)for(let x=5;x<=26;x++)if(x===5||x===26||y===5||y===26)ringPixels[(y*32+x)*4+3]=255;
dotPixels[(15*32+15)*4+3]=255;
for(const mode of ['number-glyph','letter-glyph']){
  setGlyphShape(0,mode,ringPixels);setGlyphShape(1,mode,dotPixels);
  const outer=makePlanet(0,150,350),inner=makePlanet(1,150,350);
  assert.equal(hitBody(outer,150,350,mode),false,'glyph holes are not solid circles');
  assert.equal(contact(outer,inner,mode),null,'a shape inside a hole must not collide');
  const pair=[makePlanet(0,150,350),makePlanet(0,150,350)];advance(pair,()=>{},mode);assert.equal(pair.length,1);assert.equal(pair[0].level,1);
  assert.equal(bodySpec(1,mode).name,mode==='letter-glyph'?'B':'1');
  const edge=[makePlanet(0,-20,HEIGHT+20)];advance(edge,()=>{},mode);const bounds=bodyBounds(0,mode);
  assert(edge[0].x+bounds.left>=7);assert(edge[0].y+bounds.bottom<=HEIGHT-9);
}
fakeCanvas.getImageData=()=>({data:ringPixels});
vm.runInContext("switchMode('number-glyph');balls=[makePlanet(0,150,350),makePlanet(0,150,350)];advance(balls,merged,mode);draw();saveGame();switchMode('letter-glyph');draw();switchMode('number-glyph');",app);
assert.equal(vm.runInContext('balls[0].level',app),1);assert.match(nodes['mode-picker'].textContent,/字形/);
console.log('PASS: non-circular contours, hollow hit testing, glyph merging, walls and independent saves');

const tvButtons=[0,1,2].map(()=>({disabled:false,focus(){tv.document.activeElement=this;},click(){this.clicked=true;}}));
let tvDialog=null,tvDrops=0,tvBombs=0,tvShakes=0;
const tvMenu={showModal(){tvDialog=this;tvButtons[0].focus();},close(){tvDialog=null;},querySelectorAll:()=>tvButtons};
const tvNodes={};
const tv={classicActive:false,innerHeight:540,innerWidth:960,URLSearchParams,location:{search:'?tv=1'},window:{addEventListener(){}},document:{body:{style:{setProperty(){}},classList:{add(){}}},querySelector:()=>tvDialog,querySelectorAll:()=>[]},$:id=>id==='tv-menu'?tvMenu:(tvNodes[id]||(tvNodes[id]={})),unlockAudio(){},paused:false,ended:false,bombMode:false,aim:240,WIDTH:480,togglePause(){tv.paused=!tv.paused;},requestDrop(){tvDrops++;},toggleBomb(){tvBombs++;},useShake(){tvShakes++;},reset(){tv.ended=false;},removePlanet(){},selectBombTarget(){}};
vm.createContext(tv);vm.runInContext(fs.readFileSync(__dirname+'/dist/tv.js','utf8'),tv);
assert(tvNodes['gamepad-status'].textContent);assert.doesNotMatch(tvNodes['gamepad-status'].textContent,/B |X /);assert.match(tvNodes['help-gamepad'].textContent,/Start/);
tv.window.tvInput('ok');assert.equal(tvDrops,1);tv.window.tvInput('right');assert.equal(tv.aim,258);
tv.window.tvInput('bomb');tv.window.tvInput('shake');assert.equal(tvBombs,1);assert.equal(tvShakes,1);
tv.window.tvInput('menu');tv.window.tvInput('right');tv.window.tvInput('ok');assert(tvButtons[1].clicked);assert.equal(tvDrops,1);
tv.window.tvInput('back');assert.equal(tvDialog,null);assert(tv.window.tvInput('back'));assert(tv.paused);assert.equal(tv.window.tvInput('back'),false);
tv.window.tvInput('ok');assert(!tv.paused);assert.equal(tvDrops,1);
console.log('PASS: TV remote movement, drop, items, modal focus, pause, resume and exit');

// Refill existing saves once, including previously claimed gifts and finished rounds.
for(const selectedMode of ['planet','number','letter','number-glyph','letter-glyph']){
  const result=JSON.parse(vm.runInContext(`JSON.stringify((()=>{
    switchMode('${selectedMode}');bombRefill20261105=false;bombGiftClaimed=true;
    bombs=7;score=123;best=456;ended=true;saveGame();
    const before=JSON.parse(localStorage.getItem(mode+'-save'));
    const applied=refillBombs(),after=JSON.parse(localStorage.getItem(mode+'-save'));
    bombs=99;saveGame();restoreGame();const duplicate=refillBombs();
    return {before,after,applied,duplicate,bombs};
  })())`,app));
  assert(result.applied);assert.equal(result.after.bombs,100);assert.equal(result.bombs,99);assert(!result.duplicate);
  delete result.before.bombs;delete result.before.bombRefill20261105;
  delete result.after.bombs;delete result.after.bombRefill20261105;
  assert.deepEqual(result.after,result.before,'refill preserves all other progress in '+selectedMode);
}
const failedRefill=vm.runInContext(`(()=>{
  bombRefill20261105=false;bombs=8;saveGame();
  const write=localStorage.setItem;localStorage.setItem=()=>{throw new Error('quota');};
  const applied=refillBombs();localStorage.setItem=write;
  return !applied&&bombs===8&&!bombRefill20261105;
})()`,app);
assert(failedRefill,'failed storage write must not change live items or mark refill claimed');
console.log('PASS: all five saves refill to exactly 100 once, preserving progress and handling failed writes');

const {slide2048,canMove2048,spawn2048}=require('./dist/2048.js');
const tiles=[2,2,2,2,4,0,4,8,0,0,0,0,0,0,0,0];
assert.deepEqual(slide2048(tiles,'left'),{
  next:[4,4,0,0,8,8,0,0,0,0,0,0,0,0,0,0],points:16,changed:true,merges:[0,1,4],
  tiles:[[0,0],[1,0],[2,1],[3,1],[4,4],[6,4],[7,5]].map(([from,to])=>({from,to}))
});
assert.deepEqual(slide2048(tiles,'right').next.slice(0,8),[0,0,4,4,0,0,8,8]);
assert.deepEqual(slide2048(tiles,'up').next.slice(0,8),[2,2,2,2,4,0,4,8]);
assert(!slide2048(tiles,'up').changed);
assert.deepEqual(slide2048(tiles,'down').next.slice(8),[2,0,2,2,4,2,4,8]);
const verticalMerge=slide2048([2,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0],'down');
assert.deepEqual(verticalMerge.tiles,[{from:8,to:12},{from:0,to:12}]);
assert.deepEqual(verticalMerge.merges,[12]);
const blocked=[2,4,2,4,4,2,4,2,2,4,2,4,4,2,4,2];
assert(!canMove2048(blocked));blocked[15]=4;assert(canMove2048(blocked));
const rolls=[.99,.95],empty=Array(16).fill(0);spawn2048(empty,()=>rolls.shift());
assert.equal(empty[15],4);assert.equal(empty.filter(Boolean).length,1);

const classicSource=fs.readFileSync(__dirname+'/dist/2048.js','utf8');
vm.runInContext(classicSource,app);
const previousRound=browserStorage.get('number-glyph-save');
browserStorage.set('classic-2048-save',JSON.stringify({board:[1024,1024,...Array(14).fill(0)],score:20,best:20,continued:false}));
nodes['choose-classic'].onclick();
assert.match(nodes['mode-picker'].textContent,/2048/);assert(nodes['drop-layout'].hidden);
const classicSave=()=>JSON.parse(browserStorage.get('classic-2048-save'));
vm.runInContext("classicUI.move('left')",app);
assert.equal(classicSave().board[0],2048);assert.equal(classicSave().board.filter(Boolean).length,2);
assert.equal(classicSave().score,2068);assert(!nodes['classic-continue'].hidden);
const winningSave=browserStorage.get('classic-2048-save');
vm.runInContext("classicUI.move('down')",app);
assert.equal(browserStorage.get('classic-2048-save'),winningSave,'win waits for confirmation');
nodes['classic-continue'].onclick();assert(classicSave().continued);
vm.runInContext('classicUI.select(false);classicUI.select(true);',app);
assert(nodes['classic-continue'].hidden);assert.equal(classicSave().best,2068);
vm.runInContext('classicUI.reset()',app);
assert.equal(classicSave().board.filter(Boolean).length,2);
assert.equal(classicSave().score,0);assert.equal(classicSave().best,2068);
assert.equal(browserStorage.get('number-glyph-save'),previousRound,'2048 preserves other mode saves');
const classicMoves=[];
tv.classicActive=true;tv.direction2048=vm.runInContext('direction2048',app);
tv.classicUI={move:direction=>classicMoves.push(direction),menu:()=>tvMenu.showModal(),confirm:()=>classicMoves.push('ok')};
for(const direction of ['left','right','up','down','ok'])assert(tv.window.tvInput(direction));
tv.window.tvStick(0,-1);tv.window.tvStick(0,-1);tv.window.tvStick(0,0);tv.window.tvStick(0,-1);
assert.deepEqual(classicMoves,['left','right','up','down','ok','up','up']);
tvMenu.id='classic-menu';
assert(tv.window.tvInput('back'));assert.equal(tv.window.tvInput('back'),false);
console.log('PASS: classic 2048 merges once per tile, scores, spawns, detects a blocked board, continues after winning, saves separately and accepts TV inputs');
