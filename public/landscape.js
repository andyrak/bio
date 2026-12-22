/* A small, deterministic landscape plotter. Coordinates use a 1200 x 850 artboard. */
function mountainScene(pen, variant = 0, night = false, view = {}) {
  let seed=92837;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const {line,fill,rect,dot}=pen;
  const {sin,cos,pow,abs,hypot,exp,min,max,sqrt}=Math;
  const clamp=(v,a=0,b=1)=>max(a,min(v,b));
  function mix(a,b,p){
    p=clamp(p);let q=1-p;
    return (((a>>16)*q+(b>>16)*p)<<16) | ((((a>>8)&255)*q+((b>>8)&255)*p)<<8) | ((a&255)*q+(b&255)*p)
  }
  const bg=0x090f21, top=night?0x101634:0x151934;
  const middle=night?0x343978:0x70559c, dusk=night?0x6599ba:0xe37589;
  const glow=night?0x90c9d9:0xffc996, sun=night?0xd2fbff:0xffdc90;
  const cx=767,cy=night?230:324,r=night?96:169;
  let noiseSeed=85777+variant*1103;
  const noise=Array.from({length:2048},()=>((noiseSeed=(Math.imul(noiseSeed,1664525)+1013904223)>>>0)/2147483648)-1);
  const n=x=>{let i=Math.floor(x),v=x-i;v=v*v*(3-2*v);return noise[i&2047]*(1-v)+noise[(i+1)&2047]*v};
  const fractal=x=>n(x)+.52*n(x*2.18+13)+.28*n(x*4.1+98)+.15*n(x*8.3+107)+.07*n(x*15.78);
  function gradient(y) {
    if(y<125)return mix(bg,top,y/125);
    if(y<345)return mix(top,middle,(y-125)/220);
    if(y<500)return mix(middle,dusk,(y-345)/155);
    return mix(dusk,glow,(y-500)/110)
  }
  rect(0,0,1200,850,bg);
  for(let y=0;y<623;y+=2)rect(0,y,1200,2.2,gradient(y));
  for(let i=0;i<490;i++){
    const x=rand()*1200,y=rand()*420,r0=.22+rand()*.99;
    dot(x,y,r0,0xfffafa,(.2+.78*rand())*(1-y/510));
    if(i%29===0){
      line([x-4,y,x+4,y],0xc8e1ff,.7,.67);line([x,y-4,x,y+4],0xc8e1ff,.7,.67)
    }
  }
  for(let i=310;i>0;i-=4)dot(cx,cy,r+i,sun,.003*(1-i/340));
  // The sun is drawn in bands to keep the horizon visible between scan lines.
  for(let yy=-r;yy<r;yy+=2){
    const len=sqrt(max(0,r*r-yy*yy)),f=(yy+r)/(2*r);
    if(!night && f>.41 && (yy+r)%14<Math.floor(f*5))continue;
    rect(cx-len,cy+yy,len*2,2.4,mix(sun,night?0x9bc3f3:0xff8a66,f));
  }
  if(night){
    for(let i=0;i<820;i++){const x=(rand()-.5)*2*r,y=(rand()-.5)*2*r;if(hypot(x,y)<r-4)dot(x+cx,y+cy,rand()*3+.4,0x557db1,.09)}
  }
  for(let i=0;i<50;i++){
    let x=rand()*1200,y=300+rand()*224,len=30+rand()*215;
    fill([x,y,x+.47*len,y-rand()*5,x+len,y-2,x+.54*len,y+rand()*3],glow,.06+.28*rand());
  }
  // Several increasingly close ridges form the skyline.
  for(let i=0;i<4;i++){
    let a=[-10,625];
    for(let x=-10;x<=1210;x+=3){
      const y=445+i*42+32*fractal(x/110+62*i)+8*fractal(x/52+i*46)-max(0,x-915)*.12+max(0,1-i)*16;
      a.push(x,y);
    }
    a.push(1210,625);fill(a,mix(night?0x343d73:0xa55a85,0x1c294d,i/3),.93);
  }
  // Orthographic slices of a ridged surface. The slope of each segment
  // determines how strongly the line catches the light.
  const peakX=[627,602,640,650][variant%4],lift=[346,322,370,316][variant%4];
  const depthTone=night?0x629ff0:0x8694f3;
  const ridge=(x,v)=>{
    const dx=(x-peakX)/355,dy=v*.87;
    const d=hypot(dx,dy);
    const th=Math.atan2(dy,dx);
    const angular=.109*sin(6*th+variant+1.6*d)+.064*sin(11*th-.6*d)+.046*cos(17*th+d*1.89)+.028*sin(29*th)+.014*sin(68*th);
    let f=Math.max(0,1-d*.96+angular*Math.min(1,2*d));
    let h=lift*pow(f,1.51);
    const shoulder=lift*.46*pow(max(0,1-hypot(dx-.67,dy-.22)*1.62),1.1);
    const small=lift*.36*pow(max(0,1-hypot(dx+.8,dy+.12)*1.43),1.41);
    h=max(h,shoulder+max(0,18*angular),small);
    const gran=.36*n(13*dx+3*dy)+.285*n(27*dx-7*dy)+.197*n(49*dx+6*dy)+.1*n(108*dx-10*dy)+.068*n(197*dx+9*dy);
    return h+(10+15*clamp(h/180))*gran+14*n(x/120+v)+18*n(x/53-v/2)+12*sin(1.6*x/140+v*4);
  };
  // Sample the same height field once. The camera then reslices it at any
  // azimuth without recalculating the ridges for each animation frame.
  const pitch=355*.87/40, stride=301, halfRows=136;
  const heights=new Float32Array(stride*(halfRows*2+1));
  for(let iy=-halfRows;iy<=halfRows;iy++){
    for(let j=0;j<stride;j++)heights[(iy+halfRows)*stride+j]=ridge(j*4,iy/80);
  }

  // Blend two sampled heights at each edge of the camera's sampling cell.
  function sample(x,z){
    const u=x*.25, v=z*(2/pitch)+halfRows, i=u|0,j=v|0;
    const fx=u-i,fz=v-j,idx=j*stride+i;
    const a=heights[idx]+fx*(heights[idx+1]-heights[idx]);
    const b=heights[idx+stride]+fx*(heights[idx+stride+1]-heights[idx+stride]);
    return a+fz*(b-a);
  }

  // The mountain turns around its summit. Fade to the undisturbed foothills
  // over a smooth annulus so the skyline and the shoreline stay connected.
  const fixed=new Float32Array(104*stride),weight=new Float32Array(fixed.length);
  for(let i=0;i<104;i++)for(let j=0;j<stride;j++){
    const k=i*stride+j;
    fixed[k]=heights[(2*(i-36)+halfRows)*stride+j];
    const f=clamp((460-hypot(j*4-peakX,(i-36)*pitch))/116);
    weight[k]=f*f*(3-2*f);
  }
  // Keep the underlying terrain fixed. Reproject only when the view changes.
  const rows=104,paths=Array.from({length:rows},()=>new Array(stride*2));
  const projection=new Float32Array(rows*stride);
  let lastTurn;
  function project(turn){
    if(lastTurn===turn)return;
    const c=cos(turn),s=sin(turn);
    for(let i=0;i<rows;i++){
      const depth=(i-36)*pitch,baseY=515+(i-36)*1.8;
      for(let j=0;j<stride;j++){
        const k=i*stride+j,w=weight[k],dx=4*j-peakX;
        let relief=fixed[k];
        if(w>0 && turn!==0){
          relief+=(sample(peakX+c*dx-s*depth,s*dx+c*depth)-relief)*w;
        }
        projection[k]=baseY-relief;
        paths[i][2*j]=4*j;
      }
    }
    lastTurn=turn;
  }

  // Seconds along the sweep. Linger on the visible face, then carry the
  // light through the densely overlapping lines at the foot and far side.
  const arrival=i=>.036*i+.125*clamp(i-30,0,40);
  const period=arrival(rows);
  const shine=new Float32Array(rows),halo=new Float32Array(rows);
  const drift=new Float32Array(stride),swell=new Float32Array(stride);
  const cross=new Float32Array(stride),eddy=new Float32Array(stride);
  const edge=new Float32Array(stride),visible=new Uint8Array(rows*stride);
  function breathe(seconds,vector){
    const active=seconds!=null,t=seconds||0;
    const clock=(t+arrival(38))%period;
    for(let j=0;j<stride;j++){
      const x=4*j-peakX;
      drift[j]=sin(.019*x+.97*t);
      swell[j]=cos(.019*x+.97*t);
      cross[j]=sin(.043*x-.76*t+.45*sin(t*.49));
      eddy[j]=cos(.043*x-.76*t+.45*sin(t*.49));
    }
    // Walk from front to back to flag the short strokes hidden by closer
    // lines. Preserve a margin for line width and antialiasing.
    if(vector)edge.fill(Infinity);
    for(let i=rows-1;i>=0;i--){
      const pts=paths[i],start=i*stride;
      const offset=abs(clock-arrival(i)),delta=min(offset,period-offset);
      const focus=shine[i]=active?exp(-delta*delta/.014):0;
      const wash=halo[i]=active?exp(-delta*delta/.126):0;
      const a=i*.205+.58*sin(t*.63+i*.057),b=i*.316-t*.26;
      const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
      const flex=sin(t*1.25-i*.275);
      for(let j=0;j<stride;j++){
        const k=start+j;
        let y=projection[k];
        if(active){
          const broad=drift[j]*ca+swell[j]*sa;
          const fine=cross[j]*cb+eddy[j]*sb;
          const amplitude=.39+.61*weight[k];
          // Independent phases bend each contour. As it catches the light
          // its own curve opens slightly, without scaling the entire peak.
          y-=amplitude*(3.8*broad+1.9*fine+1.6*flex+wash*(2.8+1.8*fine)+focus*1.1);
        }
        pts[2*j+1]=y;
        if(vector){
          visible[k]=y<edge[j]+3.5;
          edge[j]=min(edge[j],y);
        }
      }
    }
  }
  // Rasterize the visible contours front to back in one reusable image.
  // At each column, pixels below the nearest opaque ridge are already done.
  // This avoids thousands of path strokes and painting the valley 104 times.
  function makeSurface(context){
    const width=context.canvas.width,scale=width/1200,height=Math.ceil(672*scale);
    const image=context.createImageData(width,height),pixels=image.data;
    // The forest is opaque from its ridgeline down. Stop just below its
    // edge, allowing for antialiasing and the different layer resolutions.
    const forestLimit=new Int32Array(width);
    for(let x=0;x<width;x++){
      const u=(x+.5)/(5*scale),i=Math.floor(u);
      forestLimit[x]=min(height,Math.ceil((forest[i]+(u-i)*(forest[i+1]-forest[i])+4)*scale));
    }
    const limit=new Int32Array(width);
    function begin(){
      pixels.fill(0);
      limit.set(forestLimit);
    }
    function band(pts,k,ground,near,baseAlpha,glint,focus,tone,thickness,opacity){
      const left=pts[k]*scale;
      let x=Math.round(left);
      for(let j=k;j<k+6;j+=2){
        const start=pts[j]*scale,end=Math.round(pts[j+2]*scale);
        const slope=(pts[j+3]-pts[j+1])*.25;
        const normal=scale*sqrt(1+slope*slope);
        const radius=normal*thickness*.5,base=normal*.505;
        const glow=focus>.02?min(normal,scale*1.8)*5.5:0;
        // A contour never reaches past its two endpoints, even at a
        // near-vertical crease where projected line widths get large.
        const radiusY=max(thickness*.5,glow?5.5:0);
        const ridgeTop=(min(pts[j+1],pts[j+3])-radiusY)*scale-1;
        const reach=max(radius,base,glow)+.5;
        let y=pts[j+1]*scale+(x+.5-start)*slope;
        for(;x<end;x++,y+=slope){
          const bottom=limit[x];
          const top=max(0,Math.ceil(max(y-reach-.5,ridgeTop)));
          if(top>=bottom)continue;
          limit[x]=min(bottom,max(0,Math.ceil(y-.5)));
          for(let row=top,idx=(row*width+x)*4;row<bottom;row++,idx+=4*width){
            const distance=abs(row+.5-y);
            let c=ground,alpha=row+.5>=y?1:0;
            if(distance<reach){
              // Compose the base line, two soft highlight bands and lit edge.
              const a=baseAlpha*clamp(base+.5-distance);
              const b=glow?focus*(.085*clamp(glow+.5-distance)+.22*clamp(glow*.5+.5-distance)):0;
              const d=opacity*clamp(radius+.5-distance);
              if(a){alpha+=a*(1-alpha);c=mix(c,near,a/alpha)}
              if(b){alpha+=b*(1-alpha);c=mix(c,glint,b/alpha)}
              if(d){alpha+=d*(1-alpha);c=mix(c,tone,d/alpha)}
            }
            if(!alpha)continue;
            // Only the antialiased fringe of a closer ridge can overlap us.
            const front=pixels[idx+3]/255;
            if(front){
              alpha=front+alpha*(1-front);
              c=mix(c,(pixels[idx]<<16)|(pixels[idx+1]<<8)|pixels[idx+2],front/alpha);
            }
            pixels[idx]=c>>16;pixels[idx+1]=(c>>8)&255;pixels[idx+2]=c&255;pixels[idx+3]=alpha*255;
          }
        }
      }
    }
    return {width,context,begin,band,finish(){context.putImageData(image,0,0)}};
  }
  let cached;
  function paintTerrain(ink,{turn=0,seconds=null}={}){
    const {fill,line,context}=ink;
    if(context&&(cached?.context!==context||cached.width!==context.canvas.width))cached=makeSurface(context);
    const surface=context?cached:null;
    if(surface)surface.begin();
    project(turn);
    breathe(seconds,!surface);
    for(let row=0;row<rows;row++){
      const i=surface?rows-1-row:row;
      const v=(i-36)/40,pts=paths[i],start=i*stride;
      const factor=clamp((i-4)/99),focus=shine[i],wash=halo[i];
      const ground=mix(0x252746,0x0e2037,factor);
      if(!surface)fill(pts.concat(1200,672,0,672),ground);
      const dense=clamp(1-abs(v)*.8);
      const near=mix(depthTone,night?0x5ef1db:0x63dacb,clamp(v*1.34));
      const inShadow=mix(0x313761,0x24516c,factor);
      const glint=night?0x8fffea:0xffc495;
      const baseAlpha=.19+dense*.25;
      if(!surface)line(pts,near,1.01,baseAlpha);
      if(!surface&&focus>.02){
        line(pts,glint,11,.085*focus);
        line(pts,glint,5.5,.22*focus);
      }
      for(let k=0;k<pts.length-2;k+=6){
        const p=start+k/2;
        if(!surface&&!(visible[p]||visible[p+1]||visible[p+2]||visible[p+3]))continue;
        const j=k+6,y=pts[k+1],slope=(pts[j+1]-y)/12;
        const elev=clamp((548-y)/314);
        // Feather strokes where the moving foothills meet the tree line.
        const fade=i>81?1:clamp((elev-.005)/.03+wash);
        if(!surface&&fade<.001)continue;
        const light=clamp(.37+slope*.43+elev*.33);
        const snow=mix(near,night?0xd1f5ff:0xffddda,clamp((elev-.45)*2.15+light*.22));
        let tone=mix(inShadow,snow,light),alpha=.51+.43*light,width=1.1+elev*.52;
        if(wash>.001){
          const strength=(.36+.64*weight[p])*(.82*focus+.18*wash);
          tone=mix(tone,glint,strength);
          tone=mix(tone,night?0xeaffff:0xfff1d2,strength*light*.8);
          width+=strength*1.35;alpha=clamp(alpha+strength*.56);
        }
        if(surface)surface.band(pts,k,ground,near,baseAlpha,glint,focus,tone,width,alpha*fade);
        else if(ink.segment)ink.segment(pts,tone,width,alpha*fade,k,j);
        else line(pts.slice(k,j+2),tone,width,alpha*fade);
      }
    }
    if(surface)surface.finish();
  }
  // A browser caches the two static layers. A file export uses one pen.
  if(pen.beginForeground)pen.beginForeground();
  else paintTerrain(pen,view);
  function pine(x,y,size,c) {
    let pts=[x,y-size];
    for(let sign of [1,-1]){let side=[];for(let j=1;j<10;j++){
      let f=j/10;let w=.21*size*pow(f,.72);
      side.push(x+sign*w*(.71+rand()*.44),y-(1-f)*size,x+sign*w*.39,y-(1-f)*size-.022*size);
    }
    if(sign===1)pts.push(...side,x+.03*size,y,x-.03*size,y);else for(let i=side.length-2;i>=0;i-=2)pts.push(side[i],side[i+1]);
    }fill(pts,c);
  }
  const forest=new Float32Array(241);
  for(let j=0;j<3;j++){
    let a=[0,668],c=[0x162b45,0x102136,0x0b192f][j];
    for(let x=0;x<=1200;x+=5){
      let y=552+32*j+(23-j*4)*n(x/145+j*19)+7*n(x/42+j*7)-max(x-942,0)*.21-32*cos(.002*x+.6*j);
      if(j===0)forest[x/5]=y;
      a.push(x,y);pine(x,y+1,6+rand()*(10+5*j),c)
    }
    a.push(1200,668);fill(a,c);
  }
  const hy=627;
  for(let y=hy;y<850;y+=2)rect(0,y,1200,2.4,mix(night?0x325478:0x514768,bg,pow((y-hy)/207,.72)));
  for(let i=0;i<1850;i++){
    let u=rand(),y=hy+u*207,x=rand()*1200,len=(1.5+rand()*28)*(1+u);
    const d=abs(x-cx)/(.6+u);
    let c=mix(0x6d8fae,glow,exp(-d/80));
    line([x,y,x+len,y],c,rand()*1.2+.35,(1-u)*(.03+rand()*.43))
  }
  for(let i=0;i<122;i++){
    let u=rand(),x=cx+(rand()-.5)*(90+u*220),y=hy+u*120;
    line([x-8,y,x+14+rand()*22,y],glow,1.2,rand()*.7*(1-u))
  }
  for(let side of [0,1]){
    let a=[];
    for(let x=0;x<=1200;x+=6){
      let f=side?max(0,(x-860)/340):max(0,(445-x)/445);if(f<=0)continue;
      const y=659+side*22-96*f*f+6*fractal(x/60+side*41);
      a.push(x,y);pine(x,y+2,4+f*(22+rand()*75),bg);
    }
    const tip=side?844:461,edge=side?1210:-10;
    if(side)a.unshift(tip,683);else a.push(tip,661);
    for(let i=0;i<=35;i++){
      const f=side?1-i/35:i/35;
      a.push(tip+(edge-tip)*f,661+22*side+63*f+3*n(34*f));
    }
    fill(a,bg);
    for(let i=0;i<60;i++){
      let f=rand(),x=tip+(edge-tip)*f,y=661+22*side+63*f;
      line([x-6-rand()*28,y,x+8+rand()*23,y],bg,.82+rand()*1.6);
    }
  }
  for(let i=0;i<115;i++){
    const y=732+i;rect(0,y,1200,1.3,bg,i/115)
  }
  return paintTerrain;
}
if(typeof module==='object')module.exports=mountainScene;
