/*! PDKit – generator strojów Peloton Dynasty. Użycie: PDKit.render(kod,{variant:'home'|'alt',icon:true,size:24}) → SVG */
(function(root){
'use strict';
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PATS=[['fade','Przejście'],['dfade','Przejście ukośne'],['twotone','Dwukolor'],['halfdiag','Pół ukośnie'],['split','Pół na pół'],['hex','Plaster'],['dots','Raster'],['ridge','Góry'],['topo','Poziomice'],['waves','Fale'],['stripes','Pasy przy zamku'],['vband','Pas pionowy'],['pin','Prążki'],['diag','Skośne pasy'],['hoops','Obręcze'],['band','Pas na piersi'],['sash','Szarfa'],['chevron','Krokiew'],['zigzag','Zygzak'],['yoke','Ramiona'],['cross','Krzyż'],['argyle','Romby'],['checker','Szachownica'],['rays','Promienie'],['scales','Łuski'],['tri','Trójkąty'],['camo','Plamy'],['glitch','Glitch'],['speed','Prędkość'],['confetti','Konfetti'],['circles','Okręgi'],['plain','Gładki']];
const PAL=[['#d7262c','#1b1d24','#ffffff'],['#2aa7e6','#0d2f6b','#f2d23a'],['#f6d11b','#14151a','#d62828'],['#0f6d3a','#f5f5f0','#e3b23c'],['#ffffff','#e2001a','#0a0a0a'],['#ff6a13','#1d1f2b','#ffffff'],['#5b2a86','#f2c14e','#ffffff'],['#0a3d62','#e8eef5','#ff4d6d'],['#e84393','#151515','#ffffff'],['#2d3436','#00b894','#ffeaa7'],['#b3001b','#f1e9da','#262626'],['#9bd3f7','#1b3a5c','#ffffff'],['#00a19a','#0b1d2a','#f9c80e'],['#c5a253','#121212','#ffffff'],['#1e4cff','#ffffff','#ff2a2a'],['#7fbf3f','#16301a','#ffffff'],['#111317','#e8322b','#f5f5f5'],['#f2f0ea','#1a2a6c','#e63946'],['#ff2d87','#00c2d1','#ffffff'],['#3d2b1f','#e6b655','#f4efe6']];
const FLAGS={pl:['Polska',['#ffffff','#dc143c']],de:['Niemcy',['#000000','#dd0000','#ffce00']],fr:['Francja',['#0055a4','#ffffff','#ef4135']],it:['Włochy',['#009246','#ffffff','#ce2b37']],be:['Belgia',['#000000','#fdda24','#ef3340']],nl:['Holandia',['#ae1c28','#ffffff','#21468b']],es:['Hiszpania',['#aa151b','#f1bf00','#aa151b']],co:['Kolumbia',['#fcd116','#003893','#ce1126']],si:['Słowenia',['#ffffff','#005ce5','#ed1c24']],dk:['Dania',['#c8102e','#ffffff','#c8102e']],no:['Norwegia',['#ba0c2f','#ffffff','#00205b']],cz:['Czechy',['#ffffff','#11457e','#d7141a']],sk:['Słowacja',['#ffffff','#0b4ea2','#ee1c25']],at:['Austria',['#ed2939','#ffffff','#ed2939']],ch:['Szwajcaria',['#da291c','#ffffff','#da291c']],gb:['W. Brytania',['#012169','#ffffff','#c8102e']],ie:['Irlandia',['#169b62','#ffffff','#ff883e']],pt:['Portugalia',['#006600','#ff0000']],us:['USA',['#b22234','#ffffff','#3c3b6e']],au:['Australia',['#012169','#ffffff','#e4002b']],ua:['Ukraina',['#0057b7','#ffd700']],lt:['Litwa',['#fdb913','#006a44','#c1272d']],ee:['Estonia',['#0072ce','#000000','#ffffff']],ec:['Ekwador',['#ffdd00','#034ea2','#ed1c24']],er:['Erytrea',['#12ad2b','#4189dd','#ea0437']],za:['RPA',['#007a4d','#ffb612','#de3831']],team:['Kolory drużyny',null]};
const FONTS={ab:['Arial Black, Arial, sans-serif',900,.74,'Arial, sans-serif',700,.6],im:['Impact, Haettenschweiler, Arial Narrow, sans-serif',400,.5,'Arial, sans-serif',700,.6],vd:['Verdana, sans-serif',700,.72,'Verdana, sans-serif',400,.64],tr:['Trebuchet MS, sans-serif',700,.6,'Trebuchet MS, sans-serif',400,.54],gg:['Georgia, serif',700,.64,'Georgia, serif',400,.56],cr:['Courier New, monospace',700,.62,'Courier New, monospace',700,.62]};
const DEF={name:'Kalmora Racing',code:'KAL',country:'Polska',sp1:'Kalmora',sp2:'energy',p0:'VELTRO',p1:'NORDAX',p2:'FERVO',p3:'OSTAL',c1:'#d7262c',c2:'#1b1d24',c3:'#ffffff',ink:'auto',pattern:'fade',pc:'s',pint:'100',pmir:'0',l2:'none',l2c:'a',l2int:'60',seed:'7',emblem:'romb',emPos:'left',font:'ab',case:'up',spStyle:'flat',spColor:'auto',spPos:'mid',sp2Pos:'under',spSize:'100',smColor:'auto',logos:'all',sleeveCode:'code',collar:'s',cuff:'band',hem:'band',zip:'ink',sides:'none',sleeves:'body',shade:'hi',seams:'1',flag:'pl',flagChest:'0',alt:'white',a1:'#f4f4f2',a2:'#d7262c',a3:'#1b1d24'};
const hx=h=>{h=/^#[0-9a-f]{6}$/i.test(h)?h:'#888888';return[1,3,5].map(i=>parseInt(h.substr(i,2),16))};
const lum=h=>{const[r,g,b]=hx(h).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const ctr=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const shade=(h,f)=>'#'+hx(h).map(v=>Math.max(0,Math.min(255,Math.round(v*f))).toString(16).padStart(2,'0')).join('');
const tint=(h,f)=>'#'+hx(h).map(v=>Math.round(v+(255-v)*f).toString(16).padStart(2,'0')).join('');
const randHex=()=>'#'+[0,0,0].map(()=>Math.floor(Math.random()*256).toString(16).padStart(2,'0')).join('');
const rng=seed=>{let a=(parseInt(seed,10)||1)*2654435761>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};

function kits(s){
  const home={b:s.c1,s:s.c2,a:s.c3};
  const alt=s.alt==='white'?{b:'#f4f4f2',s:s.c1,a:s.c2}:s.alt==='dark'?{b:'#16181d',s:s.c1,a:s.c3}:s.alt==='swap'?{b:s.c2,s:s.c1,a:s.c3}:{b:s.a1,s:s.a2,a:s.a3};
  return[home,alt];
}
function autoInk(bg,k){if(lum(bg)>.45)return ctr(k.s,bg)>4?k.s:'#111111';return'#ffffff'}
function pick(mode,k,bg){
  if(mode==='w')return'#ffffff';if(mode==='b')return'#111111';
  if(mode==='s'&&ctr(k.s,bg)>1.6)return k.s;if(mode==='a'&&ctr(k.a,bg)>1.6)return k.a;
  return autoInk(bg,k);
}
const colOf=(m,k)=>m==='a'?k.a:m==='dk'?shade(k.b,lum(k.b)<.03?2.6:.62):m==='lt'?tint(k.b,.45):k.s;
const flagCols=(s,k)=>s.flag==='team'||!FLAGS[s.flag]?[k.b,k.s,k.a]:FLAGS[s.flag][1];
function hexPts(cx,cy,r){let p=[];for(let i=0;i<6;i++){const t=Math.PI/180*(60*i+30);p.push((cx+r*Math.cos(t)).toFixed(1)+','+(cy+r*Math.sin(t)).toFixed(1))}return p.join(' ')}
const RID=[0,-38,-12,-58,-22,-72,-28,-48,-6,-52,-18];
const ridge=(base,off)=>RID.map((o,i)=>`${i*40},${base+(off?RID[10-i]:o)}`).join(' ');

/* pc = kolor wzoru, ac = kolor pomocniczy, b = tło, P = prefiks id, rnd = losowanie z ziarnem */
function pattern(p,pc,ac,b,P,rnd){
  let o='';
  switch(p){
  case'fade':return`<defs><linearGradient id="${P}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pc}" stop-opacity="0"/><stop offset="1" stop-color="${pc}"/></linearGradient></defs><rect y="190" width="400" height="230" fill="url(#${P}f)"/>`;
  case'dfade':return`<defs><linearGradient id="${P}f" x1="0" y1="0" x2="1" y2="1"><stop offset=".3" stop-color="${pc}" stop-opacity="0"/><stop offset=".95" stop-color="${pc}"/></linearGradient></defs><rect width="400" height="420" fill="url(#${P}f)"/>`;
  case'twotone':return`<rect y="262" width="400" height="160" fill="${pc}"/><rect y="256" width="400" height="4" fill="${ac}"/>`;
  case'halfdiag':return`<polygon points="0,440 420,120 420,440" fill="${pc}"/><line x1="0" y1="434" x2="420" y2="114" stroke="${ac}" stroke-width="5"/>`;
  case'split':return`<rect x="200" width="200" height="420" fill="${pc}"/><rect x="196" width="8" height="420" fill="${ac}"/>`;
  case'dots':for(let y=236;y<420;y+=10)for(let x=(y/10%2)*5;x<400;x+=10){const r=Math.min(5.2,(y-236)/180*5.6);if(r>.4)o+=`<circle cx="${x}" cy="${y}" r="${r.toFixed(2)}"/>`}return`<g fill="${pc}">${o}</g>`;
  case'hex':{const r=17,w=Math.sqrt(3)*r;let row=0;for(let y=232;y<440;y+=1.5*r,row++)for(let x=(row%2?w/2:0);x<420;x+=w)o+=`<polygon points="${hexPts(x,y,r-1.5)}" opacity="${Math.min(1,(y-222)/170).toFixed(2)}"/>`;
    return`<defs><linearGradient id="${P}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pc}" stop-opacity="0"/><stop offset="1" stop-color="${pc}" stop-opacity=".55"/></linearGradient></defs><rect y="250" width="400" height="170" fill="url(#${P}f)"/><g fill="none" stroke="${ac}" stroke-width="2.2">${o}</g>`}
  case'ridge':return`<polygon points="0,420 ${ridge(318,0)} 400,420" fill="${pc}" opacity=".45"/><polyline points="${ridge(318,0)}" fill="none" stroke="${ac}" stroke-width="1.6" opacity=".7"/><polygon points="0,420 ${ridge(372,1)} 400,420" fill="${pc}"/><polyline points="${ridge(372,1)}" fill="none" stroke="${ac}" stroke-width="1.6"/>`;
  case'topo':for(let i=0;i<13;i++)o+=`<ellipse cx="312" cy="402" rx="${24+i*27}" ry="${16+i*19}" transform="rotate(${-8+i*1.5} 312 402)"/>`;for(let i=0;i<6;i++)o+=`<ellipse cx="62" cy="262" rx="${14+i*20}" ry="${10+i*15}"/>`;return`<g fill="none" stroke="${pc}" stroke-width="2" opacity=".8">${o}</g>`;
  case'waves':for(let i=0;i<8;i++){const y=236+i*24;let d=`M-20,${y}`;for(let x=-20;x<420;x+=60)d+=` q15,-${10+i} 30,0 t30,0`;o+=`<path d="${d}" opacity="${(.35+i*.09).toFixed(2)}"/>`}return`<g fill="none" stroke="${pc}" stroke-width="7">${o}</g>`;
  case'stripes':return`<rect x="176" y="40" width="10" height="380" fill="${pc}"/><rect x="214" y="40" width="10" height="380" fill="${pc}"/><rect x="168" y="40" width="3" height="380" fill="${ac}"/><rect x="229" y="40" width="3" height="380" fill="${ac}"/>`;
  case'vband':return`<rect x="158" width="84" height="420" fill="${pc}"/><rect x="152" width="4" height="420" fill="${ac}"/><rect x="244" width="4" height="420" fill="${ac}"/>`;
  case'pin':for(let x=6;x<400;x+=14)o+=`<rect x="${x}" width="2.6" height="420"/>`;return`<g fill="${pc}">${o}</g>`;
  case'diag':for(let x=-400;x<800;x+=46)o+=`<rect x="${x}" y="-300" width="22" height="1000"/>`;return`<g fill="${pc}" transform="rotate(-35 200 210)">${o}</g>`;
  case'hoops':for(let y=138;y<420;y+=46)o+=`<rect y="${y}" width="400" height="20"/>`;return`<g fill="${pc}">${o}</g>`;
  case'band':return`<rect y="150" width="400" height="104" fill="${pc}"/><rect y="144" width="400" height="4" fill="${ac}"/><rect y="256" width="400" height="4" fill="${ac}"/>`;
  case'sash':return`<g transform="rotate(38 200 210)"><rect x="-120" y="178" width="640" height="58" fill="${pc}"/><rect x="-120" y="170" width="640" height="4" fill="${ac}"/><rect x="-120" y="240" width="640" height="4" fill="${ac}"/></g>`;
  case'chevron':return`<path d="M-10,250 L200,370 L410,250" fill="none" stroke="${pc}" stroke-width="52"/><path d="M-10,212 L200,332 L410,212" fill="none" stroke="${ac}" stroke-width="6"/>`;
  case'zigzag':{let a='',c='';for(let i=0,x=-10;x<=420;x+=26,i++){a+=`${x},${i%2?282:318} `;c+=`${x},${i%2?314:350} `}return`<polyline points="${a}" fill="none" stroke="${pc}" stroke-width="12" stroke-linejoin="miter"/><polyline points="${c}" fill="none" stroke="${ac}" stroke-width="3"/>`}
  case'yoke':return`<path d="M0,0 H400 V140 L290,112 L200,128 L110,112 L0,140Z" fill="${pc}"/><path d="M0,146 L110,118 L200,134 L290,118 L400,146" fill="none" stroke="${ac}" stroke-width="4"/>`;
  case'cross':return`<rect x="124" width="40" height="420" fill="${pc}"/><rect y="250" width="400" height="40" fill="${pc}"/><g fill="none" stroke="${ac}" stroke-width="3"><path d="M120,0 V246 H0 M168,0 V246 H400 M120,420 V294 H0 M168,420 V294 H400"/></g>`;
  case'argyle':{let i=0;for(let y=120;y<460;y+=56)for(let x=0;x<440;x+=56){if((Math.round(x/56)+Math.round(y/56))%2===0)o+=`<polygon points="${x},${y-28} ${x+28},${y} ${x},${y+28} ${x-28},${y}"/>`}let l='';for(let k=-420;k<440;k+=56)l+=`M${k},92 L${k+420},512 M${k+420},92 L${k},512 `;return`<g fill="${pc}" opacity=".85">${o}</g><path d="${l}" stroke="${ac}" stroke-width="1" stroke-dasharray="4 4" opacity=".7"/>`}
  case'checker':{const q=14;for(let r=0;r<7;r++)for(let c=0;c<29;c++)if((r+c)%2)o+=`<rect x="${c*q}" y="${322+r*q}" width="${q}" height="${q}" opacity="${((r+1)/7).toFixed(2)}"/>`;return`<g fill="${pc}">${o}</g>`}
  case'rays':for(let i=0;i<18;i+=2){const a1=Math.PI*(1+i/18),a2=Math.PI*(1+(i+1)/18);o+=`<polygon points="200,470 ${(200+800*Math.cos(a1)).toFixed(0)},${(470+800*Math.sin(a1)).toFixed(0)} ${(200+800*Math.cos(a2)).toFixed(0)},${(470+800*Math.sin(a2)).toFixed(0)}"/>`}return`<g fill="${pc}" opacity=".6">${o}</g>`;
  case'scales':{let row=0;for(let y=236;y<440;y+=15,row++)for(let x=(row%2?12:0);x<420;x+=24)o+=`<path d="M${x-12},${y} a12,12 0 0 1 24,0" opacity="${Math.min(1,(y-226)/160).toFixed(2)}"/>`;return`<g fill="none" stroke="${pc}" stroke-width="2.4">${o}</g>`}
  case'tri':for(let y=220;y<420;y+=40)for(let x=0;x<400;x+=40){const f=(y-200)/220;o+=`<polygon points="${x},${y} ${x+40},${y} ${x},${y+40}" opacity="${(rnd()*f).toFixed(2)}"/><polygon points="${x+40},${y} ${x+40},${y+40} ${x},${y+40}" opacity="${(rnd()*f).toFixed(2)}"/>`}return`<g fill="${pc}">${o}</g>`;
  case'camo':for(let i=0;i<46;i++){const x=rnd()*400,y=rnd()*420,c=rnd()<.72?pc:ac;o+=`<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(14+rnd()*34).toFixed(0)}" ry="${(9+rnd()*22).toFixed(0)}" transform="rotate(${(rnd()*180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" fill="${c}"/>`}return`<g opacity=".85">${o}</g>`;
  case'glitch':for(let i=0;i<48;i++){const y=200+Math.sqrt(rnd())*220;o+=`<rect x="${(rnd()*400-20).toFixed(0)}" y="${y.toFixed(0)}" width="${(10+rnd()*70).toFixed(0)}" height="${(3+rnd()*12).toFixed(0)}" fill="${rnd()<.75?pc:ac}" opacity="${Math.min(1,(y-190)/200).toFixed(2)}"/>`}return o;
  case'speed':for(let i=0;i<15;i++){const y=118+i*19+rnd()*6,L=80+rnd()*230,left=i%2===0;o+=`<rect x="${left?-10:(410-L).toFixed(0)}" y="${y.toFixed(0)}" width="${L.toFixed(0)}" height="${(3+rnd()*4).toFixed(1)}" rx="2" fill="${rnd()<.8?pc:ac}"/>`}return`<g opacity=".9">${o}</g>`;
  case'confetti':for(let i=0;i<70;i++){const x=rnd()*400,y=40+rnd()*380;o+=`<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(5+rnd()*8).toFixed(0)}" height="${(3+rnd()*3).toFixed(0)}" fill="${rnd()<.6?pc:ac}" transform="rotate(${(rnd()*180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`}return o;
  case'circles':for(let i=1;i<10;i++)o+=`<circle cx="400" cy="420" r="${i*44}" stroke-width="${i%3===0?6:2}"/>`;return`<g fill="none" stroke="${pc}" opacity=".75">${o}</g>`;
  }return'';
}
function emblem(t,x,y,h,c){
  const r=h/2;
  switch(t){
  case'romb':return`<polygon points="${x},${y-r} ${x+r},${y} ${x},${y+r} ${x-r},${y}" fill="${c}"/>`;
  case'kolo':return`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  case'pierscien':return`<circle cx="${x}" cy="${y}" r="${r*.78}" fill="none" stroke="${c}" stroke-width="${r*.42}"/>`;
  case'kwadrat':return`<rect x="${x-r*.85}" y="${y-r*.85}" width="${r*1.7}" height="${r*1.7}" rx="${r*.25}" fill="${c}"/>`;
  case'trojkat':return`<polygon points="${x-r},${y+r*.85} ${x+r},${y+r*.85} ${x},${y-r*.9}" fill="${c}"/>`;
  case'szczyt':return`<polygon points="${x-r},${y+r*.8} ${x-r*.25},${y-r*.6} ${x+r*.1},${y} ${x+r*.45},${y-r*.85} ${x+r},${y+r*.8}" fill="${c}"/>`;
  case'skos':return`<polygon points="${x-r},${y+r} ${x-r*.35},${y+r} ${x+r*.05},${y-r} ${x-r*.6},${y-r}" fill="${c}"/><polygon points="${x-r*.05},${y+r} ${x+r*.6},${y+r} ${x+r},${y-r} ${x+r*.35},${y-r}" fill="${c}"/>`;
  case'blyskawica':return`<polygon points="${x+r*.25},${y-r} ${x-r*.6},${y+r*.15} ${x-r*.02},${y+r*.15} ${x-r*.3},${y+r} ${x+r*.6},${y-r*.2} ${x+r*.05},${y-r*.2}" fill="${c}"/>`;
  case'lisc':return`<path d="M${x-r*.8},${y+r*.8} C${x-r},${y-r*.4} ${x},${y-r} ${x+r*.9},${y-r*.9} C${x+r*.8},${y} ${x+r*.2},${y+r*.9} ${x-r*.8},${y+r*.8}Z" fill="${c}"/>`;
  case'gwiazda':{let p=[];for(let i=0;i<10;i++){const rr=i%2?r*.45:r,t=Math.PI/5*i-Math.PI/2;p.push((x+rr*Math.cos(t)).toFixed(1)+','+(y+rr*Math.sin(t)).toFixed(1))}return`<polygon points="${p.join(' ')}" fill="${c}"/>`}
  case'fala':return`<path d="M${x-r},${y-r*.1} q${r*.5},-${r*1.1} ${r},0 t${r},0" fill="none" stroke="${c}" stroke-width="${r*.42}" stroke-linecap="round"/><path d="M${x-r},${y+r*.6} q${r*.5},-${r*1.1} ${r},0 t${r},0" fill="none" stroke="${c}" stroke-width="${r*.3}" stroke-linecap="round" opacity=".7"/>`;
  }return'';
}
const BODY='M165,36 C180,50 220,50 235,36 L305,58 Q340,72 362,150 L318,180 L284,140 Q282,260 290,392 Q200,404 110,392 Q118,260 116,140 L82,180 L38,150 Q60,72 95,58 Z';
const SLV='M95,58 Q60,72 38,150 L82,180 L116,140 Q140,92 172,42 L165,36Z M305,58 Q340,72 362,150 L318,180 L284,140 Q260,92 228,42 L235,36Z';
const tc=(t,c)=>c==='up'?String(t).toUpperCase():c==='lo'?String(t).toLowerCase():String(t);
const stripesOf=(cols,total)=>{const w=total/cols.length;return cols.map((c,i)=>[w*(i+.5),w+.4,c])};
function cuffs(list){
  const nx=.563,ny=-.826,tx=.826,ty=.563;let o='';
  for(const[d,w,c]of list){const x1=38+nx*d-tx*12,y1=150+ny*d-ty*12,x2=82+nx*d+tx*12,y2=180+ny*d+ty*12;
    o+=`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${w}"/><line x1="${(400-x1).toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(400-x2).toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${w}"/>`}
  return o;
}
const hemL=list=>list.map(([d,w,c])=>`<path d="M100,${392-d} Q200,${404-d} 300,${392-d}" fill="none" stroke="${c}" stroke-width="${w}"/>`).join('');
const colL=list=>list.map(([d,w,c])=>`<path d="M160,${33+d} C180,${48+d} 220,${48+d} 240,${33+d}" fill="none" stroke="${c}" stroke-width="${w}"/>`).join('');

function sponsor(s,k,F,ink){
  const t1=tc(s.sp1,s.case),t2=tc(s.sp2,s.case);if(!t1&&!t2)return'';
  const sz=(+s.spSize||100)/100,Y={high:166,mid:192,low:226}[s.spPos]||192;
  const style=s.spStyle,plate=style==='plate'||style==='plateit',ital=style==='italic'||style==='plateit';
  const plateC=ctr(k.a,k.b)>1.8?k.a:k.s;
  const Yp=s.pmir==='y'?420-Y:Y,mocny=(+s.pint||100)>=60;
  const podTekstem=mocny&&((s.pattern==='band'&&Yp>=146&&Yp<=258)||(s.pattern==='twotone'&&Yp>=262)||(s.pattern==='yoke'&&Yp<=135));
  const txtBg=plate?plateC:(podTekstem?colOf(s.pc,k):k.b);
  const col=pick(s.spColor,k,txtBg);
  const em=s.emblem!=='none'&&t1,emSide=em&&s.emPos!=='above';
  const side=s.sp2Pos==='side'&&t2;
  const maxW=Math.min(176,160*sz)-(side?0:0);
  let o='';
  const t1Full=side?t1+' '+t2:t1;
  let fs=Math.min(46*sz,(maxW-(emSide?40*sz:0))/(Math.max(1,t1Full.length)*F[2]));
  if(s.emPos==='above'&&em)fs=Math.min(fs,40*sz);
  const emW=emSide?fs*.9+8:0,tw=t1Full.length*fs*F[2],tot=emW+tw;
  let x0=200-tot/2;const tx=s.emPos==='right'?x0:x0+emW;
  const emC=ctr(k.a,txtBg)>1.5&&k.a!==plateC?k.a:col;
  const textEl=(str,x,y,f,w,fam,wt,anchor,fill,extra)=>`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"${anchor?` text-anchor="${anchor}"`:''} textLength="${w.toFixed(1)}" lengthAdjust="spacingAndGlyphs" font-family="${fam}" font-weight="${wt}" font-size="${f.toFixed(1)}" fill="${fill}"${extra||''}>${esc(str)}</text>`;
  const deco=(str,x,y,f,w,fam,wt,anchor)=>{
    let r='';
    if(style==='shadow')r+=textEl(str,x+f*.06,y+f*.06,f,w,fam,wt,anchor,'#000',' opacity=".35"');
    const strokeC=lum(col)>.5?(ctr(k.s,'#fff')>3?k.s:'#111'):(ctr(k.a,col)>2?k.a:'#fff');
    r+=textEl(str,x,y,f,w,fam,wt,anchor,col,style==='outline'?` stroke="${strokeC}" stroke-width="${(f*.09).toFixed(1)}" paint-order="stroke" stroke-linejoin="round"`:'');
    return r};
  let block='';
  let y2=0,f2=0,w2=0;
  if(t2&&!side&&s.sp2Pos!=='none'){f2=Math.min(30*sz,150*Math.min(1.1,sz)/(t2.length*F[5]));w2=t2.length*f2*F[5];y2=s.sp2Pos==='belly'?Math.max(Y+70,322):Y+f2+8}
  if(plate&&t1){
    const ph=fs*1.25,pw=tot+fs*.7,py=Y-fs*.92;
    let ph2=ph;if(y2&&s.sp2Pos==='under')ph2=y2-py+f2*.4;
    block+=`<rect x="${(200-pw/2).toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${(Math.max(ph,ph2)).toFixed(1)}" rx="${(fs*.14).toFixed(1)}" fill="${plateC}"/>`;
  }
  if(t1){
    if(em){
      if(s.emPos==='above')block+=emblem(s.emblem,200,Y-fs-fs*.55,fs*1.1,emC);
      else{const ex=s.emPos==='right'?x0+tw+8+fs*.45:x0+fs*.45;block+=emblem(s.emblem,ex,Y-fs*.36,fs*.9,emC)}
    }
    block+=deco(t1Full,tx,Y,fs,tw,F[0],F[1],'');
  }
  if(y2){
    const c2=s.sp2Pos==='belly'?pick(s.spColor,k,k.b):col;
    if(s.sp2Pos==='belly'&&style!=='outline')block+=textEl(t2,200,y2,f2,w2,F[3],F[4],'middle',c2,'');
    else block+=deco(t2,200,y2,f2,w2,F[3],F[4],'middle');
  }
  if(ital)block=`<g transform="translate(${(Y*.176).toFixed(1)},0) skewX(-10)">${block}</g>`;
  return block;
}

function jersey(s,k,P,mini,size){
  const ic=mini==='icon';
  const ink=pick(s.ink,k,k.b),F=FONTS[s.font]||FONTS.ab,rnd=rng(s.seed);
  const sh=lum(k.s)<.02?shade(k.b,.55):shade(k.s,.7);
  const fl=flagCols(s,k),shadeF={hi:1,lo:.5,off:0}[s.shade]??1;
  const mir=s.pmir==='x'?' transform="translate(400,0) scale(-1,1)"':s.pmir==='y'?' transform="translate(0,420) scale(1,-1)"':'';
  let layer=`<g opacity="${(+s.pint||100)/100}"${mir}>${pattern(s.pattern,colOf(s.pc,k),s.pc==='a'?k.s:k.a,k.b,P+'a',rnd)}</g>`;
  if(s.l2&&s.l2!=='none')layer+=`<g opacity="${(+s.l2int||60)/100}">${pattern(s.l2,colOf(s.l2c,k),s.l2c==='a'?k.s:k.a,k.b,P+'b',rng(+s.seed+11))}</g>`;
  const sideF={dark:'#000',s:k.s,a:k.a}[s.sides];
  const sides=sideF?`<path d="M116,150 Q112,270 118,400 L142,400 Q136,270 134,150Z M284,150 Q288,270 282,400 L258,400 Q264,270 266,150Z" fill="${sideF}"${s.sides==='dark'?' opacity=".22"':''}/>`:'';
  const slvC=s.sleeves==='body'?'':s.sleeves==='dk'?shade(k.b,lum(k.b)<.03?2.6:.7):s.sleeves==='a'?k.a:k.s;
  const sleeves=slvC?`<path d="${SLV}" fill="${slvC}"/>`:'';
  const cuff={band:[[0,24,k.s],[13,3,k.a]],plain:[[0,24,k.s]],thick:[[0,40,k.s],[21,3,k.a]],triple:[[3,3,k.a],[8,3,k.s],[13,3,k.a]],flag:stripesOf(fl,15),none:[]}[s.cuff]||[];
  const hem={band:[[0,18,k.s],[11,2.5,k.a]],plain:[[0,18,k.s]],flag:stripesOf(fl,13),none:[]}[s.hem]||[];
  const colC=s.collar==='a'?k.a:s.collar==='b'?k.b:k.s;
  const collar=s.collar==='flag'?colL(stripesOf(fl,9)):s.collar==='duo'?colL([[2,6,k.s],[6.5,3,k.a]]):colL([[3,8,colC]]);
  const zipC=s.zip==='s'?k.s:s.zip==='a'?k.a:ink;
  let txt='';
  if(!mini){
    txt+=sponsor(s,k,F,ink);
    const smC=s.smColor==='auto'?ink:pick(s.smColor,k,k.b);
    const sm=(t,x,y,rot,fz)=>t?`<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="${fz||9}" letter-spacing=".6" fill="${smC}" opacity=".92"${rot?` transform="rotate(${rot} ${x} ${y})"`:''}>${esc(String(t).toUpperCase())}</text>`:'';
    const hi=s.spPos==='high';
    if(s.logos!=='none')txt+=sm(s.p0,152,hi?92:96)+sm(s.p1,248,hi?92:96);
    if(s.logos==='all'){txt+=sm(s.p3,150,352,0,9);if(s.sleeveCode!=='partner')txt+=sm(s.p2,326,116,63,10)}
    if(s.sleeveCode==='code')txt+=sm(s.code,74,116,-63,13);
    if(s.sleeveCode==='partner')txt+=sm(s.p2,74,116,-63,10)+sm(s.p2,326,116,63,10);
    if(s.flagChest==='1'){const fy=hi?100:108,fx=s.logos==='none'?240:232,h=13/fl.length;txt+=`<g transform="translate(${fx},${fy+6})">${fl.map((c,i)=>`<rect x="0" y="${(i*h).toFixed(2)}" width="20" height="${(h+.2).toFixed(2)}" fill="${c}"/>`).join('')}<rect width="20" height="13" fill="none" stroke="#000" stroke-opacity=".3" stroke-width=".6"/></g>`}
  }
  return`<svg viewBox="${ic?'20 12 360 404':'0 0 400 420'}"${size?` width="${size}" height="${size}"`:''} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Koszulka kolarska">
<defs><clipPath id="${P}c"><path d="${BODY}"/></clipPath>
<linearGradient id="${P}g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="${.3*shadeF}"/><stop offset=".22" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="${.07*shadeF}"/><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${.3*shadeF}"/></linearGradient></defs>
${ic?'':'<ellipse cx="200" cy="408" rx="118" ry="7" fill="#000" opacity=".35"/>'}
<path d="M165,36 Q200,20 235,36 C220,50 180,50 165,36Z" fill="${sh}"/>
<g clip-path="url(#${P}c)">
<rect width="400" height="420" fill="${k.b}"/>
${layer}${sleeves}${sides}${cuffs(cuff)}${hemL(hem)}${collar}
${s.seams==='1'&&!ic?'<g fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1.3"><path d="M172,42 Q140,92 116,140"/><path d="M228,42 Q260,92 284,140"/></g>':''}
<rect width="400" height="420" fill="url(#${P}g)"/>
</g>
<path d="${BODY}" fill="none" stroke="#000" stroke-opacity="${ic?.55:.3}" stroke-width="${ic?11:1.2}" stroke-linejoin="round"/>
${s.zip==='hidden'||ic?'':`<line x1="200" y1="47" x2="200" y2="396" stroke="${zipC}" stroke-opacity=".5" stroke-width="1.5"/><rect x="197" y="47" width="6" height="13" rx="2" fill="${zipC}" opacity=".9"/>`}
${txt}</svg>`;
}

/* ---------- kod stroju PD2 (krótki) ---------- */
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const PIDS=PATS.map(p=>p[0]);
/* KOLEJNOŚĆ I LISTY SĄ CZĘŚCIĄ FORMATU – nowe opcje dopisywać tylko na końcu list */
const ENUM=[['pattern',PIDS],['pc',['s','a','dk','lt']],['pmir',['0','x','y']],['l2',['none',...PIDS]],['l2c',['a','s','dk','lt']],
['emblem',['none','romb','kolo','pierscien','trojkat','skos','gwiazda','fala','kwadrat','szczyt','blyskawica','lisc']],['emPos',['left','above','right']],
['font',['ab','im','vd','tr','gg','cr']],['case',['up','as','lo']],['spStyle',['flat','outline','shadow','plate','italic','plateit']],['spColor',['auto','w','b','s','a']],
['spPos',['high','mid','low']],['sp2Pos',['under','belly','side','none']],['smColor',['auto','w','b','s','a']],['logos',['all','chest','none']],['sleeveCode',['code','partner','none']],
['collar',['s','a','b','flag','duo']],['cuff',['band','plain','triple','thick','flag','none']],['hem',['band','plain','flag','none']],['zip',['ink','s','a','hidden']],
['sides',['none','dark','s','a']],['sleeves',['body','s','a','dk']],['shade',['hi','lo','off']],['seams',['1','0']],['flag',Object.keys(FLAGS)],['flagChest',['0','1']],
['alt',['white','dark','swap','custom']],['ink',['auto','w','b','s','a']]];
const NUMS=['pint','l2int','spSize'];
const TEXTS=['name','code','country','sp1','sp2','p0','p1','p2','p3'];
const enc64=(n,len)=>{let o='';for(let i=0;i<len;i++){o=B64[n&63]+o;n=Math.floor(n/64)}return o};
const dec64=str=>{let n=0;for(const ch of str){const i=B64.indexOf(ch);if(i<0)throw new Error('zły znak');n=n*64+i}return n};
const col2=h=>{const[r,g,b]=hx(h);return enc64(r*65536+g*256+b,4)};
const str2col=t=>'#'+dec64(t).toString(16).padStart(6,'0');

function encode(s){
  let a='2';
  for(const[k,o]of ENUM){let i=o.indexOf(s[k]);if(i<0)i=Math.max(0,o.indexOf(DEF[k]));a+=B64[i]}
  for(const k of NUMS)a+=B64[Math.max(0,Math.min(63,Math.round((+s[k]||+DEF[k])/5)))];
  a+=enc64(Math.max(1,Math.min(262143,parseInt(s.seed,10)||1)),3);
  for(const k of['c1','c2','c3'])a+=col2(s[k]);
  if(s.alt==='custom')for(const k of['a1','a2','a3'])a+=col2(s[k]);
  return'PD2:'+a+'|'+TEXTS.map(k=>String(s[k]??'').replace(/[|\r\n]/g,' ').trim()).join('|');
}
function decode(code){
  code=String(code||'').trim();
  if(code.startsWith('PD1:')){
    const o=JSON.parse(decodeURIComponent(escape(atob(code.slice(4)))));const n={...DEF};
    for(const k in DEF)if(typeof o[k]==='string')n[k]=o[k].slice(0,40);return n;
  }
  if(!code.startsWith('PD2:'))throw new Error('to nie jest kod stroju');
  const parts=code.slice(4).split('|'),a=parts[0];
  if(a[0]!=='2')throw new Error('nieznana wersja kodu');
  const n={...DEF};let p=1;
  const take=len=>{if(p+len>a.length)throw new Error('kod jest ucięty');const t=a.slice(p,p+len);p+=len;return t};
  for(const[k,o]of ENUM){const i=dec64(take(1));n[k]=o[i]??DEF[k]}
  for(const k of NUMS)n[k]=String(dec64(take(1))*5);
  n.seed=String(dec64(take(3)));
  for(const k of['c1','c2','c3'])n[k]=str2col(take(4));
  if(n.alt==='custom')for(const k of['a1','a2','a3'])n[k]=str2col(take(4));
  else{n.a1=n.c1;n.a2=n.c2;n.a3=n.c3}
  TEXTS.forEach((k,i)=>{n[k]=String(parts[i+1]??'').slice(0,40)});
  return n;
}

/* ---------- ikona i wygodne renderowanie ---------- */
let seq=0;
function asState(x){return typeof x==='string'?decode(x):{...DEF,...x}}
/* render(kodLubStan,{variant:'home'|'alt', icon:true|false, size:liczba}) → tekst SVG */
function render(x,o){o=o||{};const s=asState(x);const k=kits(s)[o.variant==='alt'?1:0];return jersey(s,k,'pdk'+(seq++)+'_',o.icon?'icon':0,o.size)}
const icon=(x,variant,size)=>render(x,{variant,icon:true,size});

/* ---------- podobieństwo strojów ---------- */
const COV={fade:.3,dfade:.35,twotone:.38,halfdiag:.42,split:.5,hex:.22,dots:.15,ridge:.25,topo:.12,waves:.2,stripes:.1,vband:.2,pin:.18,diag:.48,hoops:.42,band:.25,sash:.26,chevron:.24,zigzag:.1,yoke:.3,cross:.25,argyle:.38,checker:.12,rays:.3,scales:.14,tri:.2,camo:.4,glitch:.1,speed:.15,confetti:.12,circles:.15,plain:0};
function lab(h){
  let[r,g,b]=hx(h).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});
  let x=(r*.4124+g*.3576+b*.1805)/.95047,y=r*.2126+g*.7152+b*.0722,z=(r*.0193+g*.1192+b*.9505)/1.08883;
  const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;x=f(x);y=f(y);z=f(z);
  return[116*y-16,500*(x-y),200*(y-z)];
}
const dE=(a,b)=>{const p=lab(a),q=lab(b);return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])};
const cSim=(a,b)=>Math.max(0,1-dE(a,b)/50);
function colorDist(s,variant){
  const k=kits(s)[variant==='alt'?1:0];
  const pcov=(COV[s.pattern]??.2)*((+s.pint||100)/100);
  const slv=s.sleeves!=='body'?.22:0;
  const l2=s.l2&&s.l2!=='none'?(COV[s.l2]??.2)*((+s.l2int||60)/100)*.6:0;
  const slvC=s.sleeves==='dk'?shade(k.b,lum(k.b)<.03?2.6:.7):s.sleeves==='a'?k.a:k.s;
  const items=[[colOf(s.pc,k),pcov*(1-slv)],[slvC,slv],[colOf(s.l2c,k),l2*(1-slv)]].filter(i=>i[1]>0);
  const used=items.reduce((t,i)=>t+i[1],0);
  items.unshift([k.b,Math.max(.15,1-used)]);
  const tot=items.reduce((t,i)=>t+i[1],0);
  return items.map(([c,w])=>[c,w/tot]);
}
function distSim(A,B){
  const a=A.map(i=>[...i]),b=B.map(i=>[...i]),pairs=[];
  a.forEach((x,i)=>b.forEach((y,j)=>pairs.push([cSim(x[0],y[0]),i,j])));
  pairs.sort((p,q)=>q[0]-p[0]);let sum=0;
  for(const[cs,i,j]of pairs){const m=Math.min(a[i][1],b[j][1]);if(m<=0)continue;sum+=m*cs;a[i][1]-=m;b[j][1]-=m}
  return sum;
}
/* 0..1 – jak bardzo strój podstawowy A przypomina strój B (podstawowy lub alternatywny) */
function similarity(A,B,vb){
  const cs=distSim(colorDist(A,'home'),colorDist(B,vb||'home'));
  return .85*cs+.15*(A.pattern===B.pattern?1:0);
}
/* compare(stan, listaKodów) → posortowana lista podobnych + zdublowane nazwy/kody */
function compare(s,codes){
  const out=[];let bad=0;
  for(const c of codes){
    let o;try{o=decode(c)}catch(e){bad++;continue}
    if(encode(o)===encode(s))continue;
    const home=similarity(s,o,'home'),alt=similarity(s,o,'alt');
    out.push({s:o,code:c,sim:home,simAlt:alt,
      sameCode:!!s.code&&o.code.toUpperCase()===String(s.code).toUpperCase(),
      sameName:!!s.name&&o.name.trim().toLowerCase()===String(s.name).trim().toLowerCase()});
  }
  out.sort((p,q)=>(q.sameCode||q.sameName)-(p.sameCode||p.sameName)||q.sim-p.sim);
  return{list:out,bad};
}

root.PDKit={DEF,PATS,PAL,FLAGS,FONTS,ENUM,kits,jersey,render,icon,encode,decode,similarity,compare,lum,shade,hx,randHex,esc};
})(typeof window!=='undefined'?window:globalThis);
