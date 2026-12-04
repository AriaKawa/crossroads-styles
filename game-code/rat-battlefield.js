// Paint the river into the static battlefield cache. All measurements are in board cells.
export function riverHalfWidth(y, scale) {
  return scale * (.7 + .14 * Math.sin(y / (2 * scale)));
}

export function paintRiver(ctx,height,scale,center,noise){
  const dot=Math.max(1,Math.round(scale*.055));
  for(let y=0;y<height;y+=dot){
    const middle=center(y), width=riverHalfWidth(y,scale);
    const left=Math.round(middle-width),right=Math.round(middle+width);
    ctx.fillStyle="#66563c";ctx.fillRect(left-3*dot,y,right-left+6*dot,dot);
    ctx.fillStyle="#94845b";ctx.fillRect(left-2*dot,y,right-left+4*dot,dot);
    ctx.fillStyle="#68918a";ctx.fillRect(left,y,right-left,dot);
    ctx.fillStyle="#477d7e";ctx.fillRect(left+2*dot,y,right-left-4*dot,dot);
    const drift=Math.round((.17+.06*Math.sin(y/scale*.8))*width);
    ctx.fillStyle="#315e68";ctx.fillRect(left+drift,y,Math.round(width*1.25),dot);
  }
  for(let i=0;i<height/(2*dot);i++){
    const y=Math.floor(noise(i+502)*height/dot)*dot;
    const spread=(noise(i+639)-.5)*1.08;
    const x=Math.round(center(y)+spread*scale);
    ctx.fillStyle=i%4===0?"#97b8a4":"#578784";
    ctx.fillRect(x,y,dot*(1+i%5),dot);
    if(i%6!==0)continue;
    const bank=Math.round(center(y)+(i%4===0?1:-1)*scale*(.75+.14*Math.sin(y/(2*scale))));
    ctx.fillStyle="#4a5739";ctx.fillRect(bank,y-3*dot,dot,4*dot);
    ctx.fillStyle="#899050";ctx.fillRect(bank-dot,y-2*dot,dot,dot*2);
  }
}

// Paint a few stone fragments and blades around the plot. Keep tile centers and ghost
// piece edges quiet; cache these stamps with the terrain instead of repainting per frame.
export function paintPlot(ctx,width,height,scale,rats,noise){
  const unit=Math.max(1,Math.round(scale*.05));
  for(let i=0;i<Math.ceil(width*height/(scale*scale)*1.4);i++){
    const x=Math.floor(noise(i,901)*width),y=Math.floor(noise(i,902)*height);
    if(rats){
      ctx.fillStyle="#332c335a";ctx.fillRect(x,y,unit*(2+i%3),unit*2);
      ctx.fillStyle=i%4===0?"#a083615c":"#8d68615a";
      ctx.fillRect(x+unit,y-unit,unit*(1+i%3),unit);
    }else{
      ctx.fillStyle="#283a2a69";ctx.fillRect(x,y,3*unit,unit);
      ctx.fillStyle=i%4===0?"#93955470":"#7887546b";
      ctx.fillRect(x+unit,y-unit,unit,2*unit);
      ctx.fillRect(x+2*unit,y-2*unit,unit,unit);
    }
  }
}

// Brass-capped bridge posts echo the two keeps. Draw at integer pixel coordinates.
export function bridgePosts(ctx,center,bottom,halfSpan,scale){
  const px=Math.max(1,Math.round(scale*.075));
  const top=Math.round(bottom-scale*.68);
  for(const side of [-1,1]){
    const x=Math.round(center+side*halfSpan);
    ctx.fillStyle="#352c28";ctx.fillRect(x-2*px,top-5*px,4*px,6*px);
    ctx.fillStyle="#805b3f";ctx.fillRect(x-px,top-4*px,2*px,5*px);
    ctx.fillStyle="#b58b56";ctx.fillRect(x-px,top-4*px,px,4*px);
    ctx.fillStyle="#d0ae72";ctx.fillRect(x-2*px,top-5*px,4*px,px);
    ctx.fillStyle=side<0?"#a8584d":"#809f8b";ctx.fillRect(x-px,top-2*px,2*px,px);
  }
}

// Downsample each authored pose once at its displayed resolution. Nearest-neighbor
// sampling of the full sheet at tiny sizes otherwise drops isolated eyes and weapons.
const poses=new Map();
export function siegeSprite(ctx,image,columns,rows,col,row,x,y,width,height,flip){
  const sourceW=image.naturalWidth/columns, sourceH=image.naturalHeight/rows;
  const scale=ctx.getTransform();
  const device=Math.hypot(scale.a,scale.b);
  const w=Math.max(1,Math.round(width*device)), h=Math.max(1,Math.round(height*device));
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  if(flip)ctx.scale(-1,1);
  ctx.imageSmoothingEnabled=false;
  if(w<sourceW*.8&&h<sourceH*.8){
    const key=[image.src,col,row,w,h].join("|");
    let frame=poses.get(key);
    if(!frame){
      frame=document.createElement("canvas");frame.width=w;frame.height=h;
      const paint=frame.getContext("2d");
      paint.imageSmoothingEnabled=true;paint.imageSmoothingQuality="high";
      paint.drawImage(image,col*sourceW,row*sourceH,sourceW,sourceH,0,0,w,h);
      if(poses.size>=160)poses.delete(poses.keys().next().value);
      poses.set(key,frame);
    }
    ctx.drawImage(frame,-width/2,-height,width,height);
  }else{
    ctx.drawImage(image,col*sourceW,row*sourceH,sourceW,sourceH,-width/2,-height,width,height);
  }
  ctx.restore();
}
