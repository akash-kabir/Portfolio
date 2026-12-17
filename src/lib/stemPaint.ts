import { clamp, stemWidth, type Point, type Stem, type Line } from "./garden";
import type { assignPieces } from "./peel";
import { depthColor, gardenQuality, HIGHLIGHT_WIDTH, LEGIBILITY_MAX_COVER, RIM_ALPHA, SHADOW_ALPHA } from "./gardenStyle";

type Pieces = ReturnType<typeof assignPieces>;
type Glyph = { contains: (p: Point) => boolean; left: number; right: number; top: number; bottom: number };
type Brush = CanvasRenderingContext2D;

function bodyColor(t: number, primary: boolean, back: boolean, shade: number) {
  const bronze = primary ? .15 * clamp(1 - t * 4) : 0;
  const mix = (base: number, mid: number, tip: number, brown: number) => {
    const value = t < .5 ? base + (mid - base) * t * 2 : mid + (tip - mid) * (2*t-1);
    return (value + (brown - value) * bronze) * shade;
  };
  return depthColor(mix(42,79,156,138), mix(93,143,207,106), mix(52,85,106,58), back);
}

export function preparePaint(stems: Stem[], pieces: Pieces, lines: Line[], masks: Glyph[]) {
  const ink = (p: Point) => masks.some(m => p.x>=m.left && p.x<=m.right &&
    p.y>=m.top && p.y<=m.bottom && m.contains(p));
  const scale=lines[1].cap/200;
  const silhouettes=masks.map(m=>{
    const dots: Point[]=[];
    const spacing=Math.max(1,3*scale);
    for(let x=m.left;x<m.right;x+=spacing)for(let y=m.top;y<m.bottom;y+=spacing)
      if(m.contains({x,y}))dots.push({x,y});
    return {dots, covered:0};
  });
  // Conservative circular footprints, charged against the visible ink of each
  // letter. Choose a less crowded angle before reducing a decoration's size.
  const occupied: Point[]=[];
  const entries=pieces.flat().flatMap(piece=>piece.ornaments.map(o=>({o,front:!!piece.layer})));
  entries.sort((a,b)=>Number(b.o.kind==="flower")-Number(a.o.kind==="flower"));
  for(const {o,front} of entries){
    const angle=o.anchor.angle+o.angle*Math.PI/180;
    const flower=o.kind==="flower", leaf=o.kind==="leaf";
    const radius=(flower?10:leaf?9:6)*o.size*scale;
    const length=(flower?o.stalk:leaf?18*o.size:12*o.size)*scale;
    let best=Infinity;
    const center={x:o.anchor.x,y:o.anchor.y};
    o.direction=angle;
    for(const degrees of [0,29,-29,55,-55,82,-82]){
      const direction=angle+degrees*Math.PI/180;
      const x=o.anchor.x+Math.cos(direction)*length;
      const y=o.anchor.y+Math.sin(direction)*length;
      let cost=Math.abs(degrees)/150;
      if(ink({x,y}))cost+=front?2:3;
      for(const p of occupied) cost+=clamp(1-Math.hypot(x-p.x,y-p.y)/(radius+scale*9))*2;
      if(cost<best){
        best=cost; center.x=x; center.y=y; o.direction=direction;
      }
    }
    if(o.kind==="bead")continue;
    if(front) {
      let factor=1;
      for(const {dots,covered} of silhouettes){
        if(!dots.length)continue;
        const available=LEGIBILITY_MAX_COVER*dots.length-covered;
        while(factor>.2){
          let hits=0;
          for(const p of dots)if((p.x-center.x)**2+(p.y-center.y)**2<(radius*factor)**2)hits++;
          if(hits<=available)break;
          factor*=.8;
        }
      }
      o.size*=factor;
      for(const mask of silhouettes)for(const p of mask.dots)
        if((p.x-center.x)**2+(p.y-center.y)**2<(radius*factor)**2)mask.covered++;
    }
    occupied.push(center);
  }
  if(import.meta.env.DEV)console.info("Max estimated front foliage coverage",
    Math.max(...silhouettes.map(m=>m.covered/Math.max(1,m.dots.length))).toFixed(3));

  return stems.map((s,index)=>{
    const n=s.points.length-1;
    const primary=s.kind==="primary";
    let arc=0;
    const samples=s.points.map((p,i)=>{
      const previousArc = arc;
      if(i)arc+=Math.hypot(p.x-s.points[i-1].x,p.y-s.points[i-1].y);
      const u=i/n;
      let swell=0;
      for(const o of s.ornaments) if(o.kind==="leaf")swell=Math.max(swell,clamp(1-Math.abs(o.t-u)*n));
      for(const child of s.children)swell=Math.max(swell,clamp(1-Math.abs(child.u-u)*n));
      const wobble=.08*Math.sin(12*u+index*3.1);
      const thin=s.kind==="tendril"?.69*(1-.83*u**5):1;
      const radius=.5*stemWidth(s,u)*(1+wobble+.16*swell)*thin;
      const tick=primary && radius>=1.5 && Math.floor((arc+8)/25)!==Math.floor((previousArc+8)/25);
      return {radius,arc,ink:ink(p),tick,shade:0};
    });
    for(const sample of samples){
      for(const other of samples) if(other.ink && Math.abs(other.arc-sample.arc)<=10)
        sample.shade=Math.max(sample.shade,1-Math.abs(other.arc-sample.arc)/10);
    }
    return pieces[index].map(piece=>{
      const back=!piece.layer;
      const count=Math.max(2, Math.ceil(n*(piece.i1-piece.i0)));
      const profile=Array.from({length:count+1},(_,i)=>{
        const u=piece.i0+(piece.i1-piece.i0)*i/count;
        const sample=samples[Math.round(n*u)];
        return {...sample,u,x:0,y:0,nx:0,ny:0,r:0,side:1};
      });
      const bands=[];
      for(let start=0;start<count;){
        const stop=Math.min(count,start+(primary?3:8));
        const center=profile[Math.floor((start+stop)/2)];
        const shade=back?1-.24*Math.max(center.shade,profile[start].shade,profile[stop].shade):1;
        bands.push({start,stop,color:bodyColor(center.u,primary,back,1),
          shaded:bodyColor(center.u,primary,back,shade)});
        start=stop;
      }
      return {profile,bands,back,scale,
        rim:`rgba(214,236,196,${RIM_ALPHA})`,
        shadow:`rgba(59,46,29,${SHADOW_ALPHA*.62})`,
        highlight:back?"#b7d88491":"#d1ec8da8"};
    });
  });
}

type Paint = ReturnType<typeof preparePaint>[number][number];
type Sample = Paint["profile"][number];

function ribbon(c:Brush, pts:Sample[], start:number, stop:number, low:number, high:number,
  color:string, lit=false, dx=0, dy=0, overlap=false) {
  c.beginPath();
  for(let pass=0;pass<2;pass++){
    for(let i=start;i<=stop;i++){
      const p=pts[pass?stop+start-i:i];
      const offset=p.r*(pass?low:high)*(lit?p.side:1);
      // Overpaint the preceding band by a subpixel along the tangent. The
      // underlay would otherwise show through the two antialiased end caps.
      const seam = overlap && p===pts[start] ? .85 : 0;
      const x=p.x+dx+p.nx*offset-p.ny*seam,y=p.y+dy+p.ny*offset+p.nx*seam;
      if(!pass && i===start)c.moveTo(x,y);
      else c.lineTo(x,y);
    }
  }
  c.closePath();c.fillStyle=color;c.fill();
}

export function drawStem(c:Brush, s:Stem, paint:Paint, end:number, cutStart:number, cutEnd:number,
  swell:number) {
  const {profile:pts,back,bands,scale}=paint;
  const n=s.points.length-1;
  let last=0;
  for(let i=0;i<pts.length;i++){
    const p=pts[i], u=Math.min(p.u,end);
    const j=Math.min(n-1,Math.floor(u*n)), t=u*n-j;
    const a=s.points[j], b=s.points[j+1];
    p.x=a.x+(b.x-a.x)*t;
    p.y=a.y+(b.y-a.y)*t;
    p.nx=-Math.sin(a.angle)*(1-t)-Math.sin(b.angle)*t;
    p.ny=Math.cos(a.angle)*(1-t)+Math.cos(b.angle)*t;
    p.side=clamp(.5-(p.nx+p.ny)*2)*2-1;
    const f=i/(pts.length-1);
    const taper=cutStart*clamp(1-5*f)+cutEnd*clamp(5*f-4);
    p.r=p.radius*(back?.94:1)*(1-.25*taper)*swell;
    last=i;
    if(p.u>=end)break;
  }
  const quality=gardenQuality.level;
  if(quality<5)for(let i=0;i<last;){
    if(pts[i].ink || pts[i+1].ink){i++;continue;}
    const start=i++;
    while(i<last && !pts[i+1].ink)i++;
    ribbon(c,pts,start,i,-1,1,paint.shadow,false,2*scale,3*scale);
  }
  ribbon(c,pts,0,last,-1.12,1.12,"#1f4a2b");
  for(const band of bands){
    if(band.start>=last)break;
    ribbon(c,pts,band.start,Math.min(band.stop,last),-1,1,
      quality<2?band.shaded:band.color,false,0,0,band.start>0);
  }
  ribbon(c,pts,0,last,.48-HIGHLIGHT_WIDTH,.48+HIGHLIGHT_WIDTH,paint.highlight,true);
  if(!back && quality<3){
    for(let i=0;i<last;i++){
      const p=pts[i],q=pts[i+1];
      if(!p.ink && !q.ink) continue;
      c.beginPath();
      c.moveTo(p.x+p.nx*p.side*p.r,p.y+p.ny*p.side*p.r);
      c.lineTo(q.x+q.nx*q.side*q.r,q.y+q.ny*q.side*q.r);
      c.strokeStyle=paint.rim;c.lineWidth=1;c.stroke();
    }
  }
  if(quality<4 && s.kind==="primary"){
    c.beginPath();
    for(let i=0;i<last;i++){
      const p=pts[i];
      if(!p.tick || p.r<1.5)continue;
      c.moveTo(p.x-.65*p.nx*p.r,p.y-.65*p.ny*p.r);
      c.lineTo(p.x+.2*p.nx*p.r+p.ny,p.y+.2*p.ny*p.r-p.nx);
    }
    c.strokeStyle="rgba(20,49,24,.18)";c.lineWidth=.8;c.stroke();
  }
  c.fillStyle=bands[0].color;
  if(cutStart || cutEnd){
    c.beginPath();
    if(cutStart)c.arc(pts[0].x,pts[0].y,pts[0].r*cutStart,0,Math.PI*2);
    if(cutEnd){
      const p=pts[last];
      c.moveTo(p.x+p.r*cutEnd,p.y);
      c.arc(p.x,p.y,p.r*cutEnd,0,Math.PI*2);
    }
    c.fill();
  }
}
