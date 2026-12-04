// Age every mote from impact time so its arc and expiry are independent of frame rate.
const palettes = {
  dust: ["#93734a", "#b39461", "#c6ad7c"],
  spark: ["#e6ae55", "#f4cd78", "#cf9349"],
  coin: ["#c18a40", "#edb75d", "#f5d184"],
  seizure: ["#b56a49", "#da8960", "#e5a675"]
};

export function addPixelImpact(fx, cells, kind, count, color, reduced) {
  const start = performance.now();
  const shades = palettes[color === "#ef7a62" ? "seizure" : kind];
  const dust = kind === "dust";
  for (const cell of cells) {
    for (let i=0; i<(reduced ? 1 : Math.min(5,count)); i++) {
      const side = (i % 2 ? 1 : -1);
      fx.particles.push({kind:"pixel", start, max:reduced ? 100 : (dust ? 145 : 185)+Math.random()*45,
        cx:cell.x+.18+Math.random()*.64, cy:cell.y+(dust ? .92 : .45),
        dx:reduced ? 0 : side*(.055+Math.random()*.17),
        dy:reduced ? 0 : .06+Math.random()*(dust ? .11 : .22),
        color:shades[i % shades.length], wide:!reduced && i%3===0});
    }
  }
  if(fx.particles.length>320) fx.particles.splice(0,fx.particles.length-320);
}

export function drawPixelImpact(ctx, mote, view, progress) {
  const ease = progress*(2-progress);
  const size = Math.max(1,Math.round(view.s*.055));
  const x = view.bx + view.s*(mote.cx+mote.dx*ease);
  const y = view.by + view.s*(mote.cy-mote.dy*ease+mote.dy*.7*progress*progress);
  ctx.fillStyle=mote.color;
  ctx.globalAlpha=1-progress*progress;
  ctx.fillRect(Math.round(x),Math.round(y),mote.wide&&progress<.55 ? size*2 : size,size);
}

export function ratFeedback(ctx,event,view,age,reduced) {
  const land=event.kind==="land", duration=land ? 175 : 440;
  if(age<0||age>=duration)return;
  const t=age/duration, ease=t*(2-t);
  const x=view.bx+(event.x+.5)*view.s, y=view.by+(event.y+(land?.9:.34))*view.s;
  const unit=Math.max(1,Math.round(view.s*.06));
  ctx.save();
  ctx.globalAlpha=1-t*t;
  ctx.fillStyle=event.side==="rat"?"#d39a68":"#e4bd81";
  for(const sign of [-1,1]){
    const dx=(land ? .18 : .08)+(reduced?0:ease*.12);
    ctx.fillRect(Math.round(x+sign*view.s*dx),Math.round(y-(reduced?0:Math.sin(t*2.3)*view.s*.15)),unit,unit);
  }
  if(!land){
    ctx.font="bold "+Math.max(10,Math.round(view.s*.42))+"px Figtree, sans-serif";
    ctx.textAlign="center";
    const top=Math.round(y-(reduced?0:view.s*.36*ease));
    ctx.fillStyle="#283126";ctx.fillText("+"+event.amount,Math.round(x)+1,top+1);
    ctx.fillStyle="#ffe2a1";ctx.fillText("+"+event.amount,Math.round(x),top);
  }
  ctx.restore();
}
