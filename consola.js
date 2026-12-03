const maquetaConsolaCiudadV2 = (() => {
  const cache = new Map();
  const colores = ['#7fffe0', '#ffc17a', '#ddf7ff'];
  const limitar = v => Math.max(0, Math.min(1, v));
  function forma(puntos) {
    const p = new Path2D(); p.moveTo(...puntos[0]);
    for (let i=1;i<puntos.length;i++) p.lineTo(...puntos[i]);
    p.closePath(); return p;
  }
  function borde(c,p,color,ancho) { c.strokeStyle=color; c.lineWidth=ancho; c.stroke(p); }

  function carretera(w,h) {
    const puntos=[], largo=[0]; let a=[w*.48,-2]; puntos.push(a);
    function curva(b,d,z) {
      for(let i=1;i<=20;i++) {
        const t=i/20,s=1-t;
        const q=[s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*d[0]+t*t*t*z[0],
          s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*d[1]+t*t*t*z[1]];
        const ant=puntos[puntos.length-1]; largo.push(largo[largo.length-1]+Math.hypot(q[0]-ant[0],q[1]-ant[1])); puntos.push(q);
      }
      a=z;
    }
    curva([w*.88,-2],[w+16,4],[w+13,h*.32]);
    curva([w+12,h*.81],[w*.96,h-11],[w*.85,h-8]);
    curva([w*.61,h-7],[w*.22,h-4],[w*.08,h-13]);
    curva([-17,h-21],[-15,h*.48],[-11,h*.29]);
    curva([-7,-5],[w*.17,-2],[w*.48,-2]);
    return {puntos,largo,total:largo[largo.length-1],p:forma(puntos)};
  }
  function enVia(v,d) {
    d=((d%v.total)+v.total)%v.total; let i=0,j=v.puntos.length-1;
    while(j-i>1) {const m=(i+j)>>1; if(v.largo[m]<=d)i=m;else j=m;}
    const a=v.puntos[i],b=v.puntos[j],l=v.largo[j]-v.largo[i];
    const dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l;
    return {x:a[0]+dx*(d-v.largo[i]),y:a[1]+dy*(d-v.largo[i]),dx,dy};
  }

  function preparar(g) {
    const {w,h,x0,y0}=g;
    const punto=s=>({x:s.x-x0,y:s.y-y0,r:s.r,q:s.q});
    const manos=g.manos.map(punto),bin=punto(g.bin),boton=punto(g.boton),teclas=Object.values(g.teclas).map(punto);
    const lev={x:g.lev.x-x0,top:g.lev.top-y0,bot:g.lev.bot-y0},tubo={x:g.tubo.x-x0,top:g.tubo.top-y0,bot:g.tubo.bot-y0};

    const clave=[w,h,manos.length,...manos.flatMap(s=>[s.x,s.y,s.q]),...([bin,boton,...teclas].flatMap(s=>[s.x,s.y,s.r])),
      lev.x,lev.top,lev.bot,tubo.x,tubo.top,tubo.bot].join('|');
    if(cache.has(clave)) return cache.get(clave);
    const varias=manos[0].y<bin.y,reservas=[];
    const reservar=(x,y,an,al)=>reservas.push({x,y,fin:x+an,base:y+al});
    for(const s of manos) reservar(s.x-s.q*.55-8,s.y-s.q-8,s.q*1.1+16,s.q*1.13+16);
    reservar(bin.x-bin.r-8,bin.y-bin.r-8,bin.r*2+16,bin.r*2+16);
    reservar(bin.x-46,bin.y+bin.r*.95+1,92,23);
    reservar(lev.x-20,lev.top-28,76,lev.bot-lev.top+56);
    reservar(tubo.x-18,tubo.top-29,36,tubo.bot-tubo.top+42);
    for(const s of [...teclas,boton]) {
      const r=s.r+8,an=s===boton?54:29;
      reservar(s.x-r,s.y-r,r*2,r*2);
      reservar(s.x-an,s.y+s.r+2,an*2,s===boton?27:24);
    }
    function intervalos(y,alto,extra=[]) {
      const rs=[...reservas,...extra].filter(r=>r.y<y+alto&&r.base>y).sort((a,b)=>a.x-b.x);
      const libres=[]; let x=-40;
      for(const r of rs) {if(r.x>x)libres.push([x,Math.min(w+40,r.x)]);x=Math.max(x,r.fin);}
      if(x<w+40)libres.push([x,w+40]);return libres;
    }
    const libre=new Path2D(),cortes=[...new Set([-90,h,...reservas.flatMap(r=>[r.y,r.base])])].filter(y=>y>=-90&&y<=h).sort((a,b)=>a-b);
    for(let i=1;i<cortes.length;i++) for(const [x,fin] of intervalos(cortes[i-1],cortes[i]-cortes[i-1]))
      if(fin>x)libre.rect(x,cortes[i-1],fin-x,cortes[i]-cortes[i-1]);
    const via=carretera(w,h),edificios=[],pantallas=[],calles=new Path2D(),farolas=new Path2D();
    const barrios=Array.from({length:6},()=>({caras:new Path2D(),laterales:new Path2D(),ventanas:colores.map(()=>new Path2D()),
      trazos:new Path2D(),cambian:new Path2D(),gas:Array.from({length:4},()=>new Path2D()),
      x:Infinity,y:Infinity,fin:-Infinity,base:-Infinity}));
    const distrito=(x,y)=>Math.min(5,Math.floor(Math.max(Math.abs(x-w*.5)/(w*.5),.40*Math.abs(y-h*.42)/(h*.5))*6));
    function edificio(x,base,an,al,semilla) {
      const d=Math.min(9,an*.22),y=base-al,b=barrios[distrito(x+an/2,base)],lado=forma([[x+an,y],[x+an+d,y-d*.5],[x+an+d,base-d*.5],[x+an,base]]);
      const e={x,y,an,al,d,semilla}; edificios.push(e); b.caras.rect(x,y,an,al);b.laterales.addPath(lado);
      b.x=Math.min(b.x,x);b.y=Math.min(b.y,y-d*.5);b.fin=Math.max(b.fin,x+an+d);b.base=Math.max(b.base,base);
      const paso=al>24?5.3:4.7;
      for(let yy=y+5,f=0;yy<base-3;yy+=paso,f++) for(let xx=x+3,k=0;xx<x+an-3;xx+=5.2,k++) {
        const n=ruidoFijo(semilla+f*97+k*31); if(n<.24)continue;
        const color=ruidoFijo(semilla+Math.floor(f/3)*11+Math.floor(k/3)*17)<.68?0:1;
        b.ventanas[color].rect(xx,yy,Math.min(n>.72?3.5:2.3,x+an-xx-1),al>24?2.1:1.6);
        if(n>.94)b.cambian.rect(xx,yy,2.4,2.1);
      }
      for(let yy=y+5;yy<base-2;yy+=5.4) b.ventanas[1].rect(x+an+d*.42,yy-d*.17,1.9,1.6);
      if(al>24) { b.trazos.moveTo(x+1,y+al*.48);b.trazos.lineTo(x+an,y+al*.48); }
      b.trazos.moveTo(x+1,base-1);b.trazos.lineTo(x+an,base-1);
      for(let j=0;j<4;j++) b.gas[j].rect(x,base-(j+1)*3,an,3);
    }

    let x=-23,n=0;
    while(x<w+15) {
      const an=Math.min(20+ruidoFijo(n+41)*26,w+16-x),al=31+ruidoFijo(n+23)*44,base=2+10*ruidoFijo(n+61);
      if(an<12)break;
      edificio(x,base,an,al,400+n*173);x+=an+4;n++;
    }
    for(const pos of [.035,.35,.47,.86,.96]) {
      const an=Math.min(40,w*.07),al=67+ruidoFijo(pos*100)*17;
      edificio(w*pos-an/2,5,an,al,2100+Math.round(pos*100));
    }
    pantallas.push({x:w*.115,y:-62,an:Math.min(97,w*.19),al:42},
      {x:w*.55,y:-77,an:Math.min(155,w*.26),al:64});

    const yPanel=varias?teclas[0].y-teclas[0].r-8-29:h-40;
    const solares=intervalos(yPanel-3,30).map(([a,b])=>[Math.max(6,a+3),Math.min(w-6,b-4)]).filter(([a,b])=>b-a>48);
    solares.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]));
    if(solares.length){const [a,b]=solares[0],an=Math.min(varias?87:155,b-a);pantallas.push({x:Math.min(b-an,Math.max(a,w*.69)),y:yPanel,an,al:24});}
    const ocupa=pantallas.map(p=>({x:p.x-4,y:p.y-4,fin:p.x+p.an+6,base:p.y+p.al+4}));

    for(let base=23,f=0;base<h-6;base+=23,f++) {
      const al=14+f%2*4;
      for(const [a,b] of intervalos(base-al-5,al+7,ocupa)) {
        const fin=Math.min(w+13,b-3);let x=Math.max(-17,a+3),k=0;
        while(fin-x>=13) {
          const an=Math.min(fin-x-2,14+ruidoFijo(f*73+k*19+18)*16);
          edificio(x,base,an,al,5000+f*311+k*79);x+=an+5;k++;
        }
      }
      calles.moveTo(-14,base+4);calles.lineTo(w+14,base+4);
    }
    for(const s of [...manos,bin,boton,...teclas]) {calles.moveTo(s.x-13,-1);calles.lineTo(s.x-13,h-8);}
    for(let d=0;d<via.total;d+=18){const m=enVia(via,d);farolas.rect(m.x+m.dy*5-1,m.y-m.dx*5-.6,2,1.2);}
    for(const p of pantallas) {
      p.barrio=distrito(p.x+p.an/2,p.y);p.texto=[new Path2D(),new Path2D(),new Path2D()];p.paso=4.2;p.recorrido=42;
      for(let f=0;f<10;f++) {
        const col=f%4===0?1:0,fin=p.an-9-ruidoFijo(f+4)*p.an*.2;
        p.texto[2].rect(0,f*p.paso,2,1.4);
        for(let xx=7+(f%3)*3;xx<fin;) {const an=Math.min(2+Math.floor(ruidoFijo(xx+f*17)*6),fin-xx);p.texto[col].rect(xx,f*p.paso,an,1.4);xx+=an+2;}
      }
    }
    for(const b of barrios){b.silueta=new Path2D(b.caras);b.silueta.addPath(b.laterales);}
    const p={w,h,manos,bin,boton,teclas,lev,tubo,via,libre,reservas,edificios,pantallas,barrios,calles,farolas};
    if(cache.size>=4)cache.delete(cache.keys().next().value);cache.set(clave,p);return p;
  }

  function plazas(c,p) {
    for(const m of p.manos) {
      const x=m.x-m.q*.55,y=m.y-m.q,an=m.q*1.1,al=m.q*1.13;
      poligono(c,[[x+7,y],[x+an-7,y],[x+an,y+7],[x+an,y+al],[x,y+al],[x,y+7]],'#0b171f','#2a4149',.7);
      for(let i=1;i<4;i++)linea(c,[[x+3,y+al*i/4],[x+an-3,y+al*i/4]],'#15252e',.6);
      ovalo(c,m.x,m.y+1,m.q*.53+3,m.q*.14+3,'#21333a');ovalo(c,m.x,m.y,m.q*.53,m.q*.14,'#09141a');
    }
    const b=p.bin,r=b.r+6;
    poligono(c,[[b.x-r,b.y-r*.7],[b.x-r+8,b.y-r],[b.x+r-8,b.y-r],[b.x+r,b.y-r*.7],[b.x+r,b.y+r],[b.x-r,b.y+r]],'#101e25','#33494e',.8);
    const l=p.lev;
    poligono(c,[[l.x-18,l.top-17],[l.x+8,l.top-17],[l.x+13,l.top-12],[l.x+13,l.bot+16],[l.x-18,l.bot+16]],'#15252c','#3d5256',.8);
    for(let y=l.top-10;y<l.bot+10;y+=13)linea(c,[[l.x-17,y],[l.x-11,y+6],[l.x-17,y+12]],'#31444b',1);
    const t=p.tubo; c.fillStyle='#13262d';c.fillRect(t.x-14,t.top-3,28,t.bot-t.top+5);
    for(const y of [t.top-3,t.bot+2])ovalo(c,t.x,y,15,4,'#314950');
    for(const s of [...p.teclas,p.boton]){ovalo(c,s.x,s.y+1,s.r+8,s.r+8,'#2c4348');ovalo(c,s.x,s.y,s.r+6.6,s.r+6.6,'#09171d');}
  }
  function azoteas(c,p) {
    for(const e of p.edificios) {
      const {x,y,an,d,al,semilla}=e;
      poligono(c,[[x,y],[x+d,y-d*.5],[x+an+d,y-d*.5],[x+an,y]],'#29434a','#526d70',.65);
      if(al>28) {
        c.fillStyle='#12262e';c.fillRect(x+an*.3,y-3,an*.27,3);
        linea(c,[[x+an*.3,y-3],[x+an*.57,y-3]],'#759290',.7);
        if(ruidoFijo(semilla)>.48) {linea(c,[[x+an*.72,y-1],[x+an*.72,Math.max(-89,y-8)]],'#6c9395',.7);}
      }
    }
  }
  function luzBarrio(e,i) {return limitar((e-.01-i*.105)*6);}
  function grabarBarrio(b,i) {
    b.ox=Math.floor(b.x)-1;b.oy=Math.floor(b.y)-1;
    b.capas={};const w=Math.ceil(b.fin)-b.ox+2,h=Math.ceil(b.base)-b.oy+2;
    for(const modo of ['apagado','normal','frio','calor']) {
      const capa=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');
      capa.width=w;capa.height=h;const c=capa.getContext('2d');c.translate(-b.ox,-b.oy);
      c.fillStyle=modo==='apagado'?'#071117':'#10252e';c.fill(b.caras);
      c.fillStyle=modo==='apagado'?'#050c12':'#091b24';c.fill(b.laterales);
      if(modo!=='apagado') {
        const tintas=modo==='frio'?['#8cdfff','#bddeff','#efffff']:modo==='calor'?['#a4f5c5','#ffad62','#ffe5c0']:colores;
        c.clip(b.silueta);
        for(let k=0;k<3;k++) {c.globalAlpha=.20;borde(c,b.ventanas[k],tintas[k],3.1);c.globalAlpha=1;c.fillStyle=tintas[k];c.fill(b.ventanas[k]);}
        c.globalAlpha=.64;borde(c,b.trazos,i%2?'#eeaa67':'#5ee6c4',.85);
      }
      b.capas[modo]=capa;
    }
  }
  function ventanas(c,p,t,e,distorsion,clima) {
    const frio=clima==='frio',calor=clima==='calor';
    for(let i=0;i<p.barrios.length;i++) {
      const b=p.barrios[i],luz=luzBarrio(e,i);
      if(!Number.isFinite(b.x))continue;

      if(!b.capas)grabarBarrio(b,i);
      c.globalAlpha=1;c.drawImage(b.capas.apagado,b.ox,b.oy);
      if(!luz)continue;
      c.globalAlpha=luz;c.drawImage(b.capas[frio?'frio':calor?'calor':'normal'],b.ox,b.oy);
      c.save();c.clip(b.silueta);

      const fase=Math.floor(t/(frio?7:4)+i*1.7)%4;
      if(fase===0){c.globalAlpha=.86;c.fillStyle='#0c202a';c.fill(b.cambian);}
      const salto=(distorsion*(frio?.35:1)*2+(calor?.45:0))*Math.sin(t*5+i*2.7);
      if(Math.abs(salto)>.08){c.translate(salto,0);c.globalAlpha=luz*(distorsion*.55+(calor?.18:0));c.fillStyle=calor?'#ffbb7a':'#83faff';c.fill(b.cambian);}
      c.restore();
    }
  }
  function pantalla(c,p,t,e,clima) {
    const luz=luzBarrio(e,p.barrio),frio=clima==='frio',calor=clima==='calor';
    c.save();c.globalAlpha=1;c.fillStyle='#0c1b22';c.fillRect(p.x-3,p.y-3,p.an+6,p.al+6);
    c.strokeStyle='#38545c';c.lineWidth=1;c.strokeRect(p.x-2.5,p.y-2.5,p.an+5,p.al+5);
    c.fillStyle='#061419';c.fillRect(p.x,p.y,p.an,p.al);
    if(luz) {
      c.globalAlpha=luz*.9;c.strokeStyle=calor?'#dfac68':frio?'#73badb':'#4fcbb3';c.strokeRect(p.x+.5,p.y+.5,p.an-1,p.al-1);
      c.beginPath();c.rect(p.x+2,p.y+2,p.an-4,p.al-4);c.clip();
      c.globalAlpha=luz;halo(c,p.x+p.an*.4,p.y+p.al*.4,p.an*.7,p.al,'rgba(32,197,158,.19)');
      const avance=((t*(frio?.45:1)*2.1)%p.recorrido+p.recorrido)%p.recorrido;
      c.translate(p.x+4,p.y+4-avance);
      for(let v=0;v<3;v++) {
        for(let i=0;i<3;i++){c.globalAlpha=luz;c.fillStyle=i===1?'#e9b579':frio?'#85d5f6':i===2?'#e4f4ce':'#6be3c4';c.fill(p.texto[i]);}
        c.translate(0,p.recorrido);
      }
    }
    c.restore();
  }
  function calles(c,p,e,clima) {
    c.globalAlpha=1;borde(c,p.calles,'#08151e',3.3);
    c.globalAlpha=e*.65;borde(c,p.calles,clima==='frio'?'#417aa4':clima==='calor'?'#be7b46':'#397c7b',.8);
    c.globalAlpha=1;borde(c,p.via.p,'#435863',12);borde(c,p.via.p,'#0b1722',9.8);
    c.setLineDash([5,7]);borde(c,p.via.p,'#526776',.65);c.setLineDash([]);
    c.globalAlpha=e*.18;borde(c,p.farolas,'#8de4d9',3);
    c.globalAlpha=e;c.fillStyle=clima==='calor'?'#ffc383':'#ccede0';c.fill(p.farolas);
  }
  function pintar(c,g) {
    const p=preparar(g);c.save();c.translate(g.x0,g.y0);c.lineJoin='round';
    c.beginPath();c.rect(-40,-90,p.w+80,p.h+90);c.clip();
    c.fillStyle='#07121a';c.fill(p.via.p);plazas(c,p);
    c.save();c.clip(p.libre);calles(c,p,1,null);ventanas(c,p,6,1,0,null);azoteas(c,p);
    for(const s of p.pantallas)pantalla(c,s,0,1,null);
    c.restore();c.restore();
  }
  function animar(c,g,t,estado) {
    const p=preparar(g),e=limitar(estado.energia),r=limitar(estado.radiacion),d=limitar(estado.distorsion),clima=estado.clima;
    c.save();c.translate(g.x0,g.y0);c.clip(p.libre);c.lineJoin='round';
    calles(c,p,e,clima);ventanas(c,p,t,e,d,clima);
    if(r>0) {
      c.globalAlpha=r*.13;borde(c,p.calles,'#89ff87',8);
      c.globalAlpha=r*.35;borde(c,p.calles,'#b3ff8c',1.8);
      c.globalAlpha=r*.22;borde(c,p.via.p,'#a8fa73',8);
      for(const b of p.barrios) for(let j=0;j<4;j++){c.globalAlpha=r*(.22-j*.048);c.fillStyle='#77e978';c.fill(b.gas[j]);}
    }
    for(const s of p.pantallas)pantalla(c,s,t,e,clima);
    const frio=clima==='frio',lluvia=clima==='lluvia';
    for(let i=0;i<18&&e>.01;i++) {
      const sentido=i%2?1:-1,m=enVia(p.via,i*p.via.total/18+sentido*t*(12+i%4*3)*(frio?.58:1));
      const luz=luzBarrio(e,Math.min(5,Math.floor(Math.abs(m.x/p.w-.5)*12)));if(!luz)continue;
      c.save();c.translate(m.x-m.dy*sentido*2.5,m.y+m.dx*sentido*2.5);c.transform(m.dx*sentido,m.dy*sentido,-m.dy*sentido,m.dx*sentido,0,0);
      c.globalAlpha=luz*.18;c.fillStyle='#daffff';c.fillRect(-1,-2,10,4);c.fillStyle='#ff5346';c.fillRect(-6,-1.7,5,3.4);
      c.globalAlpha=luz;c.fillStyle='#f0ffff';c.fillRect(.3,-.65,5.2,1.3);c.fillStyle='#ff7354';c.fillRect(-3.8,-.65,2.8,1.3);
      if(lluvia){c.globalAlpha=luz*.38;c.fillStyle='#8cddf4';c.fillRect(-1,3.3,9,.9);c.fillStyle='#e49b69';c.fillRect(-5,3,3,.7);}c.restore();
    }
    if(lluvia) {
      c.globalAlpha=e*.3;borde(c,p.calles,'#77c0d0',1.6);c.beginPath();
      for(let i=0;i<36;i++){const x=(i*.618034%1)*p.w,y=((i*.379+t*.35)%1)*(p.h+75)-75;c.moveTo(x,y);c.lineTo(x-1.6,y+4.8);}
      c.strokeStyle='#aed9e2';c.lineWidth=.65;c.globalAlpha=e*.36;c.stroke();
    }
    c.restore();
  }
  return {pintar,animar};
})();

function pintarConsolaCiudad(c,g) { maquetaConsolaCiudadV2.pintar(c,g); }
function animarConsolaCiudad(c,g,t,estado) { maquetaConsolaCiudadV2.animar(c,g,t,estado); }
