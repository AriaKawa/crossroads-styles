"""Apply the gallery's rendering hooks to the pinned, released V1 browser module."""
import hashlib
import json
from pathlib import Path
import re
import sys
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[2]
URL = "https://ariakawa.github.io/crossroads/assets/index-CFiK8U_8.js"
SHA256 = "c46ba8875230a537899999ee78c7f8ad8ef6b263112fcb89668ebd44ed0adcb7"
raw = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urlopen(URL).read()
assert hashlib.sha256(raw).hexdigest() == SHA256
source = raw.decode()
slots = json.loads(re.search(r"zu=JSON.parse\('(.*?)'\)", source).group(1))
assert slots == json.loads(Path(__file__).with_name("slots.json").read_text())["slots"]


def hook(original, replacement):
    global source
    assert source.count(original) == 1, original
    source = source.replace(original, replacement)


# Keep original2 as the game style for every rules, sizing and placement decision.
# Only the four image loaders receive a different cache key and URL resolver.
hook('function Mi(e,i){', '''function Mi(e,i){
  if(e==="pixel-v2")return "./hibit-art/"+jn[i].group+"/"+i+".png?v=original-rules-1";
''')
hook('const o=Vr(ur,e,n);', '''const o=e==="pixel-v2"?
  {hotspot:n==="ui-cursor-arrow"?[3,2]:n==="ui-cursor-hand"?[14,3]:undefined}:Vr(ur,e,n);''')
hook('function un(e=Qi,i,t){', '''function un(e=Qi,i,t){
  const skin=e===Qi&&document.documentElement.dataset.look==="hibit"?"pixel-v2":e;
''')
for old,new in [('let s=za.get(e)','let s=za.get(skin)'),('const y=Mi(e,g)','const y=Mi(skin,g)'),
                ('za.delete(e),g','za.delete(skin),g'),('za.set(e,s)','za.set(skin,s)'),
                ('[s,Kd(e).then','[s,Kd(skin).then'),('Gd(e).then','Gd(skin).then'),
                ('Sm(e).then(b=>(o(),b))]);t?.(),hn=l',
                 '''Sm(skin).then(b=>(o(),b)),skin==="pixel-v2"?loadPixelSeasons():null]);
  t?.();usingPixelArt=skin==="pixel-v2";setPixelBase(usingPixelArt?l:null,c,h,ta);
  cn=new Map;hh=null;
  hn=l''')]:
    hook(old,new)
hook('}},cn=new Map;let hh=null;function uh(){return hh??=', '} };let cn=new Map,hh=null;function uh(){const target=cn;return hh??=')
hook('br(i),cn.set(e,i)}catch{cn.set(e,null)', 'br(i),target.set(e,i)}catch{target.set(e,null)')
hook('i.src=Mi(oe(),ln[e].slot)' , 'i.src=Mi(usingPixelArt?"pixel-v2":oe(),ln[e].slot)')
hook('i.src=Mi(E.artStyle,`ui-tile-${t}`)','i.src=pixelBrushUrl(`ui-tile-${t}`,Mi(usingPixelArt?"pixel-v2":E.artStyle,`ui-tile-${t}`))')
hook('function ri(e,i,t,r=0){const a=', '''function ri(e,i,t,r=0){
  const seededLeaf=usingPixelArt&&i==="Autumn"&&t==="foliage"&&["oak","birch","willow"].includes(e);
  if(usingPixelArt&&!seededLeaf)return pixelView(i).scene[e];
  const a=''')
hook('n=je()[a?`${e}Winter`:e]', 'n=seededLeaf?pixelView("Summer").scene[e]:je()[a?`${e}Winter`:e]')
hook('let t=mn.get(i);return t||(t=e.createPattern(je()[i],"repeat"),mn.set(i,t))',
     'const sprite=je()[i];let t=mn.get(sprite);return t||(t=e.createPattern(sprite,"repeat"),mn.set(sprite,t))')
hook('Xo.get(i.src);d||(d=new Map,Xo.set(i.src,d))','Xo.get(i);d||(d=new Map,Xo.set(i,d))')
hook('function ds(e,i,t,r,a,n){','''function ds(e,i,t,r,a,n){
  if(usingPixelArt){selectSeason(i.season);activeSway=woodlandFrame(a,n>0)}
''')
hook('for(const{sx:v,sy:k,ch:x,cy:S}of g){',
     'if(usingPixelArt&&activeSway>=0)drawWoodland(e,i,t,c,h,Pe,activeSway,ri,Ze,pi);else for(const{sx:v,sy:k,ch:x,cy:S}of g){')
hook('Te(e,ri(i,n,c?"evergreen":"foliage",o),t,r,l)',
     '''const sprite=ri(i,n,c?"evergreen":"foliage",o);
  if(usingPixelArt&&activeSway>=0)drawVillageCrown(e,sprite,Ze(sprite),t,r,l,activeSway,o,()=>{});
  else Te(e,sprite,t,r,l)''')
hook('e.drawImage(I,0,0),e.restore()}if(m>=12)', 'e.drawImage(I,0,0),e.restore();if(usingPixelArt)selectSeason(c)}if(m>=12)')
hook('function ru(e){','''function ru(e){
  if(usingPixelArt)updatePixelBrushes(me(C),key=>Mi("pixel-v2",key),tu);
''')
# Align the pitch of the grass pattern in tile and backdrop; authored pigments
# already include each season, so skip V1's additional grass tint on this skin.
hook('a*(Ui()?.85:1.5)/n.width','a*(usingPixelArt?3.43:Ui()?.85:1.5)/n.width')
hook('Yi(e,"grass",o,Ui()?.85:1.5)','Yi(e,"grass",o,usingPixelArt?3.43:Ui()?.85:1.5)')
hook('function Mh(e,i,t){','function Mh(e,i,t){if(usingPixelArt)return;')
hook('await un(E.artStyle,Nb)', 'E.artStyle=Qi;await un(E.artStyle,Nb)')
hook('tu(),Oe("title"),document.fonts', '''tu(),Oe("title");
  if(new URLSearchParams(location.search).get("village")==="reference"){
    C=referenceVillage(fr(203617),oi,tt,Lr,ba,ud);ae=false;hr=true;F=wr();st();Oe("play");ze();Lt();
  }
  document.fonts''')
prefix = '''// Generated from the released Crossroads V1 bundle by tools/pixel-seasons/build_release.py.
import {loadPixelSeasons,setPixelBase,pixelView,pixelBrushUrl,updatePixelBrushes} from "./pixel-release-seasons.js?v=original-rules-1";
import {drawVillageCrown,drawWoodland,woodlandFrame} from "./pixel-release-woodland.js?v=original-rules-1";
import {referenceVillage} from "./reference-village.js";
let usingPixelArt=false,activeSway=-1;
function selectSeason(season){
  const view=pixelView(season);
  hn=view.scene; Zd(view.workers); Xd(view.animals);
}
export async function switchGalleryArt(look){
  const prior=document.documentElement.dataset.look;
  document.documentElement.dataset.look=look;
  try{await un(Qi);E.artStyle=Qi;tu();ze();}
  catch(error){document.documentElement.dataset.look=prior;throw error;}
}
'''
(ROOT/"game-code/pixel-release.js").write_text(prefix + source)
