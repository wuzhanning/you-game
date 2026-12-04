/* A small fixed-step circle simulation. */
const PLANETS = [
  {name:'水星',r:19,color:'#c5becd',shade:'#a59aae'},
  {name:'火星',r:25,color:'#edac98',shade:'#d98274'},
  {name:'金星',r:32,color:'#eed293',shade:'#dcb970'},
  {name:'海王星',r:39,color:'#a8b8df',shade:'#829acd'},
  {name:'地球',r:47,color:'#96c6cf',shade:'#72aeb9'},
  {name:'天王星',r:55,color:'#acd7d0',shade:'#83b7ad'},
  {name:'土星',r:64,color:'#d2b8df',shade:'#b298c7'},
  {name:'木星',r:73,color:'#e4b392',shade:'#c99375'},
  {name:'太阳',r:84,color:'#ffd66b',shade:'#f5a938'},
  {name:'红巨星',r:94,color:'#f58b78',shade:'#c64f64'},
  {name:'黑洞',r:104,color:'#42345e',shade:'#21182f'}
];
const PLANTS=[
  {name:'种子',r:18,color:'#f0dfc5',shade:'#91633e'},
  {name:'嫩芽',r:24,color:'#e5f4bc',shade:'#80b75a'},
  {name:'小草',r:31,color:'#ddf2cf',shade:'#5fac65'},
  {name:'三叶草',r:39,color:'#c8ebd4',shade:'#3c9b68'},
  {name:'蕨类',r:47,color:'#d8e9bf',shade:'#608d42'},
  {name:'向日葵',r:56,color:'#fff0b3',shade:'#e7b63e'},
  {name:'仙人掌',r:65,color:'#d3eadb',shade:'#468f76'},
  {name:'灌木',r:74,color:'#dce7ae',shade:'#88a443'},
  {name:'小树',r:84,color:'#c0e5ce',shade:'#4a986a'},
  {name:'大树',r:96,color:'#acd9c9',shade:'#2b785a'}
];
const OCEAN=[
  {name:'虾',r:18,color:'#ffe0d5',shade:'#e47e66'},
  {name:'海星',r:24,color:'#ffe5ad',shade:'#e7a444'},
  {name:'螃蟹',r:31,color:'#ffc6c2',shade:'#d85662'},
  {name:'海龟',r:39,color:'#d4edb8',shade:'#579963'},
  {name:'小鱼',r:47,color:'#ffe8a7',shade:'#e5ac37'},
  {name:'河豚',r:56,color:'#e9e8bc',shade:'#aca360'},
  {name:'海狮',r:65,color:'#d5c6bc',shade:'#947b6c'},
  {name:'海豚',r:74,color:'#b8e6ed',shade:'#4eabbd'},
  {name:'虎鲸',r:84,color:'#c5d3e2',shade:'#34475f'},
  {name:'蓝鲸',r:96,color:'#b1d7f4',shade:'#508bc3'}
];
const FRUITS=[
  {name:'蓝莓',r:19,color:'#687bd1',shade:'#394b99'},
  {name:'樱桃',r:25,color:'#ed526e',shade:'#b62448'},
  {name:'草莓',r:32,color:'#ff716e',shade:'#cf3a4f'},
  {name:'猕猴桃',r:40,color:'#a6d85b',shade:'#8d673e'},
  {name:'苹果',r:49,color:'#f55d4d',shade:'#bc343a'},
  {name:'香蕉',r:59,color:'#ffe17a',shade:'#e6aa34'},
  {name:'哈密瓜',r:70,color:'#f2c784',shade:'#a4a762'},
  {name:'菠萝',r:83,color:'#f5ca4c',shade:'#cf932c'},
  {name:'大西瓜',r:99,color:'#74bd65',shade:'#287e4d'}
];
const DOUBLE_COLORS=[
  '#cbc4d4','#f6a992','#f7d468','#91b5ee','#78cfca','#9cd482',
  '#c5a2ee','#f3b56d','#f294bd','#b9d26b','#79cbe8','#ee8b88',
  '#99a0eb','#d6ba95','#75c6a6','#e8a4da','#dfaeeb','#b1c9df'
];
const WIDTH=480, HEIGHT=580, LIMIT=94;
function makePlanet(level,x,y){return {level,x,y,vx:0,vy:0,age:0};}
function baseMode(mode){return mode.replace('-glyph','');}
function isGlyphMode(mode){return mode.endsWith('-glyph');}
function maxLevel(mode){
  switch(baseMode(mode)){
    case 'number':return Number.MAX_SAFE_INTEGER;
    case 'letter':return 25;
    case 'fruit':return FRUITS.length-1;
    case 'ocean':return OCEAN.length-1;
    case 'plant':return PLANTS.length-1;
    case 'double':return 52; // 2**52 is the last power of two within the safe integer range.
    default:return PLANETS.length-1;
  }
}
const glyphShapes=new Map();
function bodySpec(level,mode='planet'){
  mode=baseMode(mode);
  if(mode==='planet')return PLANETS[level];
  if(mode==='fruit')return FRUITS[level];
  if(mode==='ocean')return OCEAN[level];
  if(mode==='plant')return PLANTS[level];
  if(mode==='double'){
    const color=DOUBLE_COLORS[level%DOUBLE_COLORS.length];
    return {name:String(2**level),r:bodyRadius(level,mode),color,shade:'#766583'};
  }
  const name=mode==='letter'?String.fromCharCode(65+level):String(level);
  return {...PLANETS[level%PLANETS.length],name,r:Math.min(104,19+level*7)};
}
function bodyRadius(level,mode='planet'){return mode==='plant'?PLANTS[level].r:mode==='ocean'?OCEAN[level].r:mode==='fruit'?FRUITS[level].r:mode!=='planet'?Math.min(104,19+level*7):PLANETS[level].r;}
// Upright glyphs use a low-resolution compound-circle outline, including holes.
// ponytail: 32px masks keep CPU bounded; use polygon rigid bodies if rotation is added.
function setGlyphShape(level,mode,pixels){
  const r=bodyRadius(level,mode),step=r/16,points=[],cells=new Map();
  for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(pixels[(y*32+x)*4+3]>100){
    const point={x:(x-15.5)*step,y:(y-15.5)*step};points.push(point);cells.set(y*32+x,point);
  }
  const radius=step*.72;
  const bounds=points.length?{left:Math.min(...points.map(p=>p.x))-radius,right:Math.max(...points.map(p=>p.x))+radius,top:Math.min(...points.map(p=>p.y))-radius,bottom:Math.max(...points.map(p=>p.y))+radius}:{left:-r,right:r,top:-r,bottom:r};
  glyphShapes.set(mode+':'+level,{points,cells,step,radius,...bounds});
}
function bodyBounds(level,mode){const r=bodyRadius(level,mode);return glyphShapes.get(mode+':'+level)||{left:-r,right:r,top:-r,bottom:r};}
function hitBody(body,x,y,mode){
  const shape=glyphShapes.get(mode+':'+body.level);
  return shape?shape.points.some(p=>Math.hypot(body.x+p.x-x,body.y+p.y-y)<=shape.radius):Math.hypot(body.x-x,body.y-y)<=bodyRadius(body.level,mode);
}
function contact(a,b,mode){
  const sa=glyphShapes.get(mode+':'+a.level),sb=glyphShapes.get(mode+':'+b.level);
  if(!sa||!sb){const dx=b.x-a.x,dy=b.y-a.y,sum=bodyRadius(a.level,mode)+bodyRadius(b.level,mode);if(dx*dx+dy*dy>=sum*sum)return null;const d=Math.hypot(dx,dy);return {nx:d?dx/d:1,ny:d?dy/d:0,overlap:sum-d};}
  if(a.x+sa.right<=b.x+sb.left||b.x+sb.right<=a.x+sa.left||a.y+sa.bottom<=b.y+sb.top||b.y+sb.bottom<=a.y+sa.top)return null;
  let result=null;const sum=sa.radius+sb.radius,reach=Math.ceil(sum/sb.step);
  for(const pa of sa.points){
    const col=Math.round((a.x+pa.x-b.x)/sb.step+15.5),row=Math.round((a.y+pa.y-b.y)/sb.step+15.5);
    for(let y=Math.max(0,row-reach);y<=Math.min(31,row+reach);y++)for(let x=Math.max(0,col-reach);x<=Math.min(31,col+reach);x++){
      const pb=sb.cells.get(y*32+x);if(!pb)continue;
      const dx=b.x+pb.x-a.x-pa.x,dy=b.y+pb.y-a.y-pa.y,d2=dx*dx+dy*dy;
      if(d2>=sum*sum)continue;const d=Math.sqrt(d2),overlap=sum-d;
      if(!result||overlap>result.overlap)result={nx:d?dx/d:1,ny:d?dy/d:0,overlap};
    }
  }
  return result;
}
function shakeBodies(balls,ticks){
  const force=Math.sin((48-ticks)*Math.PI/8)*.38;
  for(const b of balls){b.vx=Math.max(-4,Math.min(4,b.vx+force));if(ticks===48){b.vy=-2.5-(b.x%17)/17;b.age=0;}}
}
function advance(balls,onMerge,mode='planet'){
  const limit=maxLevel(mode);
  for(const b of balls){b.age++;b.vy+=.14;b.vx*=.993;b.x+=b.vx;b.y+=b.vy;}
  // ponytail: O(n²) pairs suit this small board; use a spatial grid if the board grows.
  for(let pass=0;pass<6;pass++){
    for(let i=0;i<balls.length;i++){
      const a=balls[i];
      for(let j=i+1;j<balls.length;j++){
        const b=balls[j],ra=bodyRadius(a.level,mode),rb=bodyRadius(b.level,mode);
        const collision=contact(a,b,mode);if(!collision)continue;
        if(a.level===b.level&&a.level<limit){
          const level=a.level+1,merged=makePlanet(level,(a.x+b.x)/2,(a.y+b.y)/2);
          merged.vx=(a.vx+b.vx)/2;merged.vy=Math.min(0,(a.vy+b.vy)/2);merged.age=24;
          balls.splice(j,1);balls.splice(i,1,merged);onMerge(merged);return;
        }
        const {nx,ny,overlap}=collision,ma=ra*ra,mb=rb*rb,wa=mb/(ma+mb),wb=ma/(ma+mb);
        a.x-=nx*overlap*wa;a.y-=ny*overlap*wa;b.x+=nx*overlap*wb;b.y+=ny*overlap*wb;
        const velocity=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
        if(velocity<0){const impulse=-velocity*1.12;a.vx-=impulse*nx*wa;a.vy-=impulse*ny*wa;b.vx+=impulse*nx*wb;b.vy+=impulse*ny*wb;}
      }
    }
    for(const b of balls){const bounds=bodyBounds(b.level,mode);
      if(b.x+bounds.left<7){b.x=7-bounds.left;b.vx=Math.abs(b.vx)*.3;}
      if(b.x+bounds.right>WIDTH-7){b.x=WIDTH-7-bounds.right;b.vx=-Math.abs(b.vx)*.3;}
      if(b.y+bounds.bottom>HEIGHT-9){b.y=HEIGHT-9-bounds.bottom;b.vy=-Math.abs(b.vy)*.12;b.vx*=.97;}
    }
  }
}
if(typeof module!=='undefined')module.exports={baseMode,isGlyphMode,maxLevel,glyphShapes,setGlyphShape,bodyBounds,hitBody,contact,bodySpec,bodyRadius,shakeBodies,PLANETS,FRUITS,OCEAN,PLANTS,makePlanet,advance,WIDTH,HEIGHT,LIMIT};
