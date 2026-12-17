import { clamp, type Attachment } from "./garden";
import { BACK_LAYER_DARKEN, SHADOW_ALPHA } from "./gardenStyle";
import type { assignPieces } from "./peel";

type Brush = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const pi = Math.PI;
const turn = 2 * pi;
const tile = 72, pixels = tile * 2, columns = 16;

function shape(c: Brush, d: string, fill: Paint, edge?: string, width = .45) {
  const path = new Path2D(d);
  c.fillStyle = fill;
  c.fill(path);
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(path);
  }
  return path;
}

function dot(c: Brush, x: number, y: number, r: number, color: Paint, h = r) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, h, 0, 0, turn);
  c.fill();
}

function wash(c: Brush, x: number, y: number, r: number, light: string, dark: string) {
  const g = c.createRadialGradient(x - .32*r, y - .35*r, 0, x, y, r);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  return g;
}

function line(c: Brush, d: string, color: Paint, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(new Path2D(d));
}

const leaves = [
  "M5 0 C11 -10 22 -8 32 -1 C24 7 13 10 5 0Z",
  "M5 0 Q13 -5 35 -2 Q17 6 5 0Z",
  "M6 0 C0 -12 17 -12 29 0 C16 13 1 10 6 0Z",
  "M5 0 Q8 -4 12 -6 L12 -5 16 -7 16 -6 20 -7 20 -6 24 -6 24 -5 28 -4 28 -3 33 -1 28 2 28 1 24 4 24 3 20 6 20 5 16 7 16 6 12 6 12 5 Q8 5 5 0Z",
];

function leaf(c: Brush, o: Attachment, detailed: boolean) {
  const lightSide = Math.cos(o.direction) - Math.sin(o.direction) >= 0 ? 1 : -1;
  const hue = [126, 105, 79][o.tint] + Math.sin(o.phase) * 6;
  const tone = [29, 38, 49][o.tint] + Math.cos(o.phase * 2) * 5;
  const fill = c.createLinearGradient(5, 0, 32, 0);
  fill.addColorStop(0, `hsl(${hue},36%,${tone-9}%)`);
  fill.addColorStop(.75, `hsl(${hue-5},43%,${tone+13}%)`);
  fill.addColorStop(1, o.tint === 2 ? "#c8ae62" : "#acd078");
  line(c, "M-.6 0Q2 1 7 0", "#486d36", 1.15);
  c.save();
  c.scale(1, lightSide * o.twist);
  const blade = shape(c, leaves[o.variant], fill, "#cedf9e", .5);
  c.clip(blade);
  shape(c, "M3 0Q15 1 36 -1V-14H3Z", "#f3ffad42");
  shape(c, "M3 0Q15 1 36 -1V14H3Z", "#153e322f");
  dot(c, 15, -3, 7, wash(c,15,-3,7,"#fffcc25c","#fffcc200"), 3.8);
  if (detailed) {
    const rise = o.variant === 1 ? 3 : 7;
    for (let i=0;i<6;i++) {
      const x = 7 + i * 3.35;
      for (const side of [-1,1]) {
        const y = side * rise * (1 - i * .065);
        line(c, `M${x} ${.4-i*.14}q4 ${y*.23} 7 ${y}`, "#f5f6bc40", .55);
      }
    }
  }
  line(c,"M4 0Q16 1 33 -1","#ecf5aaab",.65);
  c.restore();
}

const palettes = [
  ["#d3bc8a","#fffef5","#ffffff"], ["#caac8a","#fff3d5","#fffefa"],
  ["#b84370","#ef94b2","#ffe1df"], ["#aa416c","#e77890","#ffcfa9"],
  ["#d87927","#ffcc4d","#fff5ac"], ["#c34b40","#f58664","#ffe3ae"],
  ["#653c96","#a287e5","#ebe1ff"], ["#5551a4","#9cacf1","#efe9ff"],
  ["#3458a6","#71a8f6","#d0edff"], ["#434493","#9997f3","#e2eaff"],
  ["#a23963","#da7397","#ffe3d6"], ["#c85547","#ff9676","#ffdeac"],
  ["#bb534d","#f5978d","#ffe2d2"], ["#ac386a","#ed80ae","#ffdcee"],
  ["#b03f3f","#f57969","#ffd4ac"], ["#c28248","#ffe0aa","#fffbe3"],
  ["#4f3878","#9260c2","#e1c4f8"], ["#43408c","#806fd8","#ddd7ff"],
];

function petal(c: Brush, colors: string[], path: string, back: boolean) {
  const g = c.createLinearGradient(0, 1, 0, -10);
  g.addColorStop(0, colors[0]);
  g.addColorStop(.56, colors[1]);
  g.addColorStop(1, colors[2]);
  c.save();
  const outline = shape(c, path, g, colors[0], .32);
  c.clip(outline);
  if (back) {
    c.fillStyle = "#68234130";
    c.fillRect(-12,-15,24,20);
  }
  line(c, "M0 0Q-1 -5 -2 -9 M.4 -1Q1 -5 2 -8", "#89354f32", .38);
  line(c, "M0 -1Q-.35 -6 .4 -10", "#fffadc87", .55);
  c.restore();
}

function disc(c: Brush, cosmos: boolean) {
  dot(c,0,0,4.6,wash(c,0,0,4.6,"#923345b0","#80212e00"));
  dot(c,0,0,2.65,wash(c,0,0,2.65,"#fff890","#b25b19"));
  for(let i=0;i<10;i++) {
    const a=i*turn/10, r=cosmos?2.85:1.8;
    dot(c, r*Math.cos(a), r*Math.sin(a), cosmos?.5:.29, cosmos?"#ffe05e":"#9a561a");
  }
  dot(c,-.8,-1,.58,"#fffbd6");
}

function flower(c: Brush, o: Attachment, f: number) {
  const v=o.variant, colors=palettes[2*v+o.tint];
  const open = (delay: number) => {
    const u=clamp((f-delay)/(1-delay));
    return 1+(u-1)**2*(2.25*(u-1)+1.25);
  };
  function layer(delay: number, draw: () => void) {
    const amount = open(delay);
    if (amount <= 0) return;
    c.save();
    c.rotate((amount-1)*.24);
    c.scale(amount,amount);
    draw();
    c.restore();
  }
  shape(c,"M-3 1L-4 -3L-1 -1L0 -5L2 -1L4 -3L2 2L0 3Z","#548144");
  if (v===5) {
    petal(c, colors, "M0 2C-8 0 -7 -9 0 -11C6 -9 8 0 0 2Z",false);
    shape(c,"M0 3Q-6 2 -6 -6L-1 -1L1 -5L2 -1L6 -6Q5 2 0 3Z","#548244","#b3c875");
    return;
  }
  if (v===2 || v===6) {
    for (const side of [-1,1]) layer(side<0?0:.13,()=>{
      c.rotate(side*(v===6?.72:.32));
      petal(c,colors,v===6?"M0 1C-10 -1 -10 -10 -6 -9Q-3 -13 0 -10Q6 -11 4 -6Q4 -2 0 1Z":
        "M0 2Q-8 0 -6 -11L0 -8L4 -11Q7 -1 0 2Z",true);
    });
    layer(.38,()=>petal(c,colors,v===6?"M0 3Q-8 1 -5 -6Q0 -3 5 -6Q6 2 0 3Z":
      "M0 2Q-7 0 -5 -9Q-1 -6 4 -11Q8 -2 0 2Z",false));
  } else if (v===3) {
    layer(0,()=>dot(c,0,7,6,wash(c,0,7,6,colors[1],colors[0]),3));
    layer(.27,()=>{
      c.scale(1,-1);
      petal(c,colors,"M0 1Q-5 1 -5 -6L-8 -10L-3 -9L0 -12L3 -9L8 -10L5 -5Q5 1 0 1Z",false);
      dot(c,0,-11,.9,"#f5cd48");
    });
  } else if (v===8) {
    line(c, "M0 2Q-2 -6 1 -16","#66834d",.9);
    for(let i=0;i<9;i++) layer(.06*i,()=>{
      c.translate(0,-1.75*i);
      c.rotate((i%2?1:-1)*.86);
      c.scale(.43-i*.022,.48-i*.021);
      petal(c,colors,"M0 1Q-8 -7 -4 -9L0 -7Q8 -11 5 -5Z",i%2===0);
    });
  } else {
    const cluster = v===4 ? [[-5,0],[2,-6],[5,3],[-2,5]] : [[0,0]];
    for (const [x,y] of cluster) {
      c.save();
      c.translate(x,y);
      if(v===4)c.scale(.42,.42);
      const count = [11,8,0,0,5,0,0,7][v];
      const rings = v===7 ? 3 : 2;
      for (let ring=0;ring<rings;ring++) layer(.27*ring,()=>{
        const scale=1-ring*(v===7?.31:.16);
        c.scale(scale,scale);
        for(let i=0;i<count;i++){
          c.save();
          c.rotate(turn*i/count + ring*.49);
          const d = v===0 ? "M0 0C-3 -2 -3 -10 0 -10C3 -10 3 -3 0 0Z" :
            v===7 ? "M0 0C-7 -3 -9 -11 -2 -10Q6 -11 6 -7Q4 -2 0 0Z":
            "M0 0C-6 -2 -6 -10 -2 -10L0 -9L2 -10C7 -10 6 -3 0 0Z";
          petal(c,colors,d,ring===0);
          c.restore();
        }
      });
      layer(.5,()=>{
        if(v===7)line(c,"M0 0Q-1 -2 -2 0C-3 3 3 3 3 0Q3 -4 -2 -3",colors[0],.9);
        else disc(c,v===1);
      });
      c.restore();
    }
  }
  dot(c,-2,-3,7,wash(c,-2,-3,7,"#fffbe650","#fffbe600"));
}

function filler(c:Brush,o:Attachment) {
  if(o.kind==="bead"){
    dot(c,0,0,1.55,wash(c,0,0,1.55,"#e9e993","#527438"));
  } else if(o.kind==="fern"){
    line(c,"M0 0Q14 1 31 -3","#668545",.85);
    for(let i=0;i<8;i++)for(const side of [-1,1]){
      c.save();
      c.translate(4+3.3*i,-.04*i*i);
      c.rotate(side*.74);
      c.scale(1-.07*i,1-.055*i);
      shape(c,"M0 0Q3 -3 9 0Q3 3 0 0",side<0?"#94ad52":"#598044","#b9cb73",.28);
      c.restore();
    }
  } else {
    const berry=o.kind==="berries", count=berry?2+o.variant:7;
    for(let i=0;i<count;i++) {
      const x=berry?12+i*2:13+(i*7)%11, y=(i-(count-1)*.5)*(berry?5:2.4);
      line(c,`M0 0Q8 0 ${x} ${y}`,berry?"#84633d":"#729057",berry?.8:.49);
      c.save();
      c.translate(x,y);
      c.rotate(-o.direction);
      if(berry) {
        dot(c,0,0,3.25,wash(c,0,0,3.25,"#bd8099","#7a3b5e"));
        dot(c,-1,-1,.77,"#ffe0db");
      }else{
        dot(c,0,0,1.8,"#cfb09f");
        dot(c,-.25,-.3,1.48,i%2?"#fffdf4":"#ffdddd");
        dot(c,0,0,.45,"#d1a050");
      }
      c.restore();
    }
  }
}

function tileCanvas() {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=pixels;
  return canvas.getContext("2d",{willReadFrequently:true})!;
}

type Sprite = {
  first:number; count:number; x:number; y:number; angle:number;
  size:number; small?:number; ratio:number;
};
type Source = { sprite: Sprite; ornament: Attachment; back: boolean };
type Crop = { x: number; y: number; w: number; h: number };
export type Atlas = {
  sheet: ImageBitmap; compact: ImageBitmap; crops: Crop[];
  sprites: Sprite[]; sources: Source[];
};
type Pieces = ReturnType<typeof assignPieces>;

// Spacing can change the number of leaves after resize. Match the new
// attachment list to the warm atlas once per layout, outside the ticker.
export function bindAtlas(atlas: Atlas, pieces: Pieces) {
  for (const piece of pieces.flat()) for (const o of piece.ornaments) {
    let best = Infinity;
    let source: Source | undefined;
    for (const candidate of atlas.sources) {
      const art = candidate.ornament;
      if (candidate.back !== (piece.layer === 0) || art.kind !== o.kind) continue;
      const score = (art.variant === o.variant ? 0 : 100) +
        (art.tint === o.tint ? 0 : 3) + (art.flip === o.flip ? 0 : .1) +
        1 - Math.cos(art.direction - o.direction) + Math.abs(art.size - o.size) +
        Math.abs(art.stalk - o.stalk) * .05;
      if (score < best) {
        source = candidate;
        best = score;
      }
    }
    if (!source) throw new Error("Missing botanical sprite: " + o.kind);
    const {sprite, ornament} = source;
    const ratio = o.size / ornament.size;
    o.stalk = ornament.stalk * ratio;
    atlas.sprites[o.index] = {
      ...sprite, ratio, size: sprite.size * ratio,
      angle: o.anchor.angle + ornament.direction - o.direction,
    };
  }
}

export function flowerCenter(o:Attachment, scale:number) {
  return { x:o.anchor.x+Math.cos(o.direction)*o.stalk*scale,
    y:o.anchor.y+Math.sin(o.direction)*o.stalk*scale };
}

// Bake in screen orientation. Only the change in tangent and the local flutter
// are applied at draw time, so lighting stays consistent around a curling stem.
export async function bakeAtlas(pieces:Pieces, idle:()=>Promise<void>):Promise<Atlas> {
  const sheet=document.createElement("canvas");
  const sprites:Sprite[]=[];
  const sources: Source[] = [];
  const crops: Crop[] = [];
  const frames = (o:Attachment) => o.kind==="leaf" ? 2 : o.kind==="flower" && o.variant!==5 ? 10 : 1;
  const entries=pieces.flat().flatMap(p=>p.ornaments.map(o=>({o,back:p.layer===0})));
  // Reserve the other depth treatment for species that may switch layers.
  for (const {o,back} of entries.slice()) {
    if (!entries.some(e => e.back !== back && e.o.kind === o.kind && e.o.variant === o.variant))
      entries.push({o,back:!back});
  }
  sheet.width=columns*pixels;
  sheet.height=Math.ceil(entries.reduce((n,e)=>n+frames(e.o),0)/columns)*pixels;
  const atlas=sheet.getContext("2d")!, ink=tileCanvas(), shade=tileCanvas();
  let index=0;
  for(const {o,back} of entries){
    const size=o.size*(back?.94:1);
    const distance=o.kind==="flower"?o.stalk*.68:o.kind==="bead"?0:15*size;
    const x=tile/2-distance*Math.cos(o.direction);
    const y=tile/2-distance*Math.sin(o.direction);
    const count=frames(o);
    const sprite={first:index,count:o.kind==="leaf"?1:count,x,y,angle:o.anchor.angle,size,ratio:1,
      small:o.kind==="leaf"?index+1:undefined};
    sources.push({sprite,ornament:o,back});
    sprites[o.index] ??= sprite;
    for(let k=0;k<count;k++){
      if(index%24===0) await idle();
      ink.clearRect(0,0,pixels,pixels);
      ink.save();
      ink.scale(2,2);
      ink.translate(x,y);
      ink.rotate(o.direction);
      ink.lineCap="round";
      if(o.kind==="flower"){
        const l=o.stalk;
        const bend=o.flip ? -l*.34 : l*.34;
        line(ink,`M-.5 0Q${l*.55} ${bend} ${l} 0`,"#4d783f",1.42);
        line(ink,`M0 -.2Q${l*.55} ${bend-.36} ${l} -.2`,"#b7d673",.46);
        ink.translate(l,0);
        ink.rotate(-o.direction+.46*Math.sin(o.phase));
        ink.scale(size,size);
        flower(ink,o,count>1?k/(count-1):1);
      }else{
        ink.scale(size,size);
        if(o.kind==="leaf"){
          ink.transform(1,o.flip?-.055:.055,0,1,0,0);
          leaf(ink,o,k===0);
        }else filler(ink,o);
      }
      ink.restore();
      const data=ink.getImageData(0,0,pixels,pixels);
      const rgba=data.data;
      let left=tile, top=tile, right=0, bottom=0;
      for(let i=0;i<rgba.length;i+=4){
        if(!rgba[i+3])continue;
        const x = Math.floor((i / 4 % pixels) / 2);
        const y = Math.floor(i / (8 * pixels));
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        if(!back)continue;
        const gray=rgba[i]*.3+rgba[i+1]*.59+rgba[i+2]*.11;
        for(let channel=i;channel<i+3;channel++)
          rgba[channel]=(.88*rgba[channel]+.12*gray)*(1-BACK_LAYER_DARKEN);
      }
      if(back) ink.putImageData(data,0,0);
      // Tight frame bounds include two pixels of padding plus the shadow.
      left = Math.max(0, left - 2);
      top = Math.max(0, top - 2);
      crops.push({x:left, y:top, w:Math.min(tile,right+6)-left, h:Math.min(tile,bottom+7)-top});
      const sx=(index%columns)*pixels, sy=Math.floor(index/columns)*pixels;
      shade.clearRect(0,0,pixels,pixels);
      shade.drawImage(ink.canvas,0,0);
      shade.globalCompositeOperation="source-in";
      shade.fillStyle="#35271c";
      shade.fillRect(0,0,pixels,pixels);
      shade.globalCompositeOperation="source-over";
      // Nine translucent impressions soften the contact shadow during baking.
      atlas.globalAlpha=SHADOW_ALPHA/9;
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)
        atlas.drawImage(shade.canvas,sx+4+a*2,sy+6+b*2);
      atlas.globalAlpha=1;
      atlas.drawImage(ink.canvas,sx,sy);
      index++;
    }
  }
  // Snapshot the sheet once. A 1x mip avoids high-quality downsampling of
  // every 2x frame on each draw on standard-density displays.
  const [full, compact] = await Promise.all([
    createImageBitmap(sheet),
    createImageBitmap(sheet, {resizeWidth:sheet.width/2, resizeHeight:sheet.height/2, resizeQuality:"high"}),
  ]);
  return {sheet:full, compact, crops, sprites, sources};
}

export function drawSprite(c:Brush, atlas:Atlas, o:Attachment, scale:number,
  elapsed:number, angle:number, stationary:boolean, dpr:number) {
  const sprite=atlas.sprites[o.index];
  const leaf=o.kind==="leaf";
  const progress=clamp(elapsed/(leaf?.11:.08));
  const length=leaf?clamp((progress-.12)/.88):progress;
  const width=leaf?clamp(progress/.35):progress;
  const stretch=1 + (length-1)**2 * (2.2*(length-1)+1.2);
  const frame=leaf && sprite.small!==undefined && 30*sprite.size*scale<10 ? sprite.small :
    sprite.first+Math.floor(clamp((elapsed-.035)/.095)*(sprite.count-1));
  const p=o.anchor;
  c.save();
  c.translate(stationary?Math.round(p.x*dpr)/dpr:p.x,stationary?Math.round(p.y*dpr)/dpr:p.y);
  const turnAngle=angle-sprite.angle;
  c.rotate(leaf?Math.round(turnAngle*1800/pi)*pi/1800:turnAngle);
  if(leaf && progress<1){
    c.rotate(o.direction);
    c.scale(stretch,width);
    c.rotate(-o.direction);
  }
  const ratio=scale*sprite.ratio*(leaf?1:progress);
  const {x,y,w,h} = atlas.crops[frame];
  const density = scale*dpr <= 1.1 ? 1 : 2;
  c.drawImage(density===1 ? atlas.compact : atlas.sheet,
    ((frame%columns)*tile+x)*density,(Math.floor(frame/columns)*tile+y)*density,
    w*density,h*density,(x-sprite.x)*ratio,(y-sprite.y)*ratio,w*ratio,h*ratio);
  c.restore();
}
