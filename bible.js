/* Biblia 3D (Three.js r128 + GSAP ScrollTrigger), solo en la sección data-b="verse".
   La sección se fija: la Biblia sube, se abre, pasan sus páginas (texto real a dos columnas),
   la cámara se acerca a Mateo 28:18-20 hasta que se lee, y al final se cierra.
   Las hojas tienen la curva de un libro abierto y se hacen sombra entre sí.
   Una sección con data-hz pasa sus paneles de lado al hacer scroll (solo escritorio). */
{
/* Mateo 28:16-20 (RVR1960). El tercer valor es donde empiezan las palabras de Jesús (en rojo). */
const MISION=[[16,'Pero los once discípulos se fueron a Galilea, al monte donde Jesús les había ordenado.'],[17,'Y cuando le vieron, le adoraron; pero algunos dudaban.'],
  [18,'Y Jesús se acercó y les habló diciendo: Toda potestad me es dada en el cielo y en la tierra.','Toda'],
  [19,'Por tanto, id, y haced discípulos a todas las naciones, bautizándolos en el nombre del Padre, y del Hijo, y del Espíritu Santo;','Por'],
  [20,'enseñándoles que guarden todas las cosas que os he mandado; y he aquí yo estoy con vosotros todos los días, hasta el fin del mundo. Amén.','enseñándoles']];

const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const cl=v=>Math.min(1,Math.max(0,v)),sm=v=>{v=cl(v);return v*v*(3-2*v)},lerp=(a,b,t)=>a+(b-a)*t;
const sec=document.querySelector('[data-b="verse"]');
let pin=null;

/* 1 · coreografía del scroll, en el orden de la página */
if(window.gsap&&window.ScrollTrigger){
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ignoreMobileResize:true}); /* las barras del navegador móvil no recalculan nada */
  document.querySelectorAll('[data-b="verse"],[data-hz]').forEach(s=>{
    if(s===sec){if(window.THREE)pin=ScrollTrigger.create({trigger:s,start:'top top',end:'+=260%',pin:true});}
    else if(innerWidth>=760&&!reduce){
      const tr=s.querySelector('.hz-track');s.classList.add('hz-on');
      gsap.to(tr,{x:()=>-(tr.scrollWidth-innerWidth),ease:'none',scrollTrigger:{trigger:s,start:'top top',pin:true,scrub:.6,end:()=>'+='+(tr.scrollWidth-innerWidth),invalidateOnRefresh:true}});
    }
  });
}

/* 2 · el libro */
if(pin&&window.BIBLIA){
  const fonts=Promise.race([Promise.all(['400 40px "EB Garamond"','italic 400 40px "EB Garamond"','600 40px "EB Garamond"'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,2500))]);
  sec.classList.add('live');
  let done=false;const go=()=>{if(done)return;done=true;fonts.then(start,start).catch(e=>{sec.classList.remove('live');pin.kill(true);console.warn('Biblia 3D no disponible',e);});};
  /* se prepara con la portada ya en movimiento, o antes si el visitante se acerca */
  new IntersectionObserver((es,ob)=>{if(es.some(e=>e.isIntersecting)){ob.disconnect();go();}},{rootMargin:'200% 0px'}).observe(sec);
  addEventListener('load',()=>setTimeout(()=>window.requestIdleCallback?requestIdleCallback(go,{timeout:3000}):go(),2600));
}

/* se arma por partes y cede el paso entre una y otra, para no trabar la página */
const rest=()=>new Promise(r=>setTimeout(r,16));
async function start(){
  const canvas=document.getElementById('bible'),titleEl=sec.querySelector('.v-top'),refEl=sec.querySelector('.v-ref');
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputEncoding=THREE.sRGBEncoding;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(30,1,.1,100);cam.position.set(0,0,12);
  const col=h=>new THREE.Color(h).convertSRGBToLinear();

  /* reflejos de estudio para el dorado y el cuero */
  {const room=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer);
    room.add(new THREE.Mesh(new THREE.BoxGeometry(20,20,20),new THREE.MeshBasicMaterial({color:0x17191d,side:THREE.BackSide})));
    const soft=(w,h,x,y,z,k)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(k,k*.95,k*.86),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);room.add(m);};
    soft(8,5,-5,7,6,4);soft(3,9,8,1,3,1.6);
    scene.environment=pm.fromScene(room,.04).texture;pm.dispose();}
  scene.add(new THREE.HemisphereLight(0xfff6e8,0x8a8478,.5));
  const key=new THREE.DirectionalLight(0xfff1dc,.72);key.position.set(-5,5,8);key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:22});key.shadow.bias=-.0006;key.shadow.normalBias=.02;key.shadow.radius=5;
  scene.add(key);

  await rest();
  const aniso=renderer.capabilities.getMaxAnisotropy(),SERIF='"EB Garamond", Georgia, serif',PW=1024,PH=1317;
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  function canvasTex(w,h,draw,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);if(srgb)t.encoding=THREE.sRGBEncoding;t.anisotropy=aniso;return t;}
  /* se dibuja siempre en 1024x1317; k es la resolución real */
  function mk(draw,mirror,k=1){const t=canvasTex(Math.round(PW*k),Math.round(PH*k),g=>{g.scale(k,k);draw(g);});if(mirror){t.wrapS=THREE.RepeatWrapping;t.repeat.x=-1;}return t;}
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

  /* papel biblia: fibras y la tinta del reverso que se transparenta */
  const fibre=document.createElement('canvas');fibre.width=PW;fibre.height=PH;{const g=fibre.getContext('2d');g.fillStyle='#faf3e3';g.fillRect(0,0,PW,PH);
    for(let i=0;i<4200;i++){g.fillStyle=`rgba(120,90,50,${.015+rnd()*.035})`;g.fillRect(rnd()*PW,rnd()*PH,1+rnd()*3,1+rnd());}
    g.fillStyle='rgba(70,50,30,.028)';for(let y=150;y<1340;y+=44)for(const x0 of[84,532])for(let x=x0;x<x0+400;){const w=20+rnd()*60;g.fillRect(x,y-14,w,13);x+=w+11;}}
  await rest();
  function paper(g,spineLeft){g.drawImage(fibre,0,0);
    const gr=g.createLinearGradient(spineLeft?0:PW,0,spineLeft?170:PW-170,0);
    gr.addColorStop(0,'rgba(70,44,20,.5)');gr.addColorStop(.3,'rgba(80,52,26,.16)');gr.addColorStop(1,'rgba(90,60,30,0)');g.fillStyle=gr;g.fillRect(0,0,PW,PH);}

  /* composición: dos columnas justificadas, cada versículo en su párrafo */
  const SZ=36,LH=44,CWD=408,X=[84,532],TOP=172,ROWS=24;
  const mctx=document.createElement('canvas').getContext('2d');
  function flow(items){const lines=[];
    items.forEach(it=>{
      if(it.h){lines.push({gap:1},{h:it.h});return;}
      const [n,text,redFrom]=it,words=[{t:String(n),n:1}];let red=false;
      text.split(' ').forEach(w=>{if(redFrom&&w===redFrom)red=true;words.push({t:w,red});});
      let cur=[],lw=26;
      const push=last=>{lines.push({w:cur,last,ind:cur[0]&&cur[0].n?26:0,v:n,hi:!!redFrom});cur=[];lw=0;};
      words.forEach(w=>{mctx.font=w.n?`600 23px ${SERIF}`:`400 ${SZ}px ${SERIF}`;w.w=mctx.measureText(w.t).width;
        const gap=cur.length?(cur[cur.length-1].n?6:9):0;if(cur.length&&lw+gap+w.w>CWD)push(false);
        lw+=(cur.length?gap:0)+w.w;cur.push(w);});
      if(cur.length)push(true);});
    return lines;}
  function column(g,lines,x,y0=TOP){let hy=null;
    lines.forEach((ln,i)=>{const y=y0+i*LH;
      if(ln.gap)return;
      if(ln.h){g.fillStyle='#1b2f86';g.font=`600 32px ${SERIF}`;g.textAlign='center';g.fillText(ln.h,x+CWD/2,y);g.textAlign='left';return;}
      if(ln.hi){g.fillStyle='rgba(240,196,70,.3)';const wd=ln.last?ln.w.reduce((a,w)=>a+w.w+9,ln.ind):CWD;g.fillRect(x-8,y-33,wd+16,LH+.5);hy=hy||[y-33,0];hy[1]=y+12;}
      const tot=ln.w.reduce((a,w)=>a+w.w,0),free=CWD-ln.ind-tot,gaps=ln.w.length-1,sp=ln.last||!gaps?9:Math.min(26,free/gaps);let cx=x+ln.ind;
      ln.w.forEach(w=>{if(w.n){g.font=`600 23px ${SERIF}`;g.fillStyle='#8a6a17';g.fillText(w.t,cx,y-11);cx+=w.w+(ln.last?6:Math.min(sp,8));}
        else{g.font=`400 ${SZ}px ${SERIF}`;g.fillStyle=w.red?'#a3171c':'#1f1a17';g.fillText(w.t,cx,y);cx+=w.w+sp;}});});
    return hy;}
  function frameP(g,left,book,num){g.fillStyle='#2b2320';g.font=`600 32px ${SERIF}`;g.textAlign=left?'left':'right';g.fillText(book,left?84:PW-84,96);
    g.textAlign=left?'right':'left';g.font=`400 28px ${SERIF}`;g.fillText(String(num),left?PW-84:84,96);g.textAlign='left';
    g.fillStyle='rgba(43,35,32,.55)';g.fillRect(84,114,PW-168,1.6);g.fillStyle='rgba(43,35,32,.3)';g.fillRect(PW/2-.8,136,1.6,TOP+(ROWS-1)*LH-122);}
  function page(g,left,book,num,lines){paper(g,!left);frameP(g,left,book,num);column(g,lines.slice(0,ROWS),X[0]);return column(g,lines.slice(ROWS,ROWS*2),X[1]);}

  const B=window.BIBLIA,P2=ROWS*2,gen=flow([{h:'CAPÍTULO 1'},...B.gen]),prov=flow([{h:'CAPÍTULO 3'},...B.prov]),isa=flow([{h:'CAPÍTULO 55'},...B.isa,...B.prov]);
  /* Mateo corrido: las últimas tres columnas antes de 28:16 llenan la hoja izquierda y la primera columna derecha */
  const mt=flow([...B.mt27,{h:'CAPÍTULO 28'},...B.mt28]),mision=flow(MISION),head3=mt.slice(-ROWS*3),prev=mt.slice(0,-ROWS*3);
  const N=5,F=.75,side=(l,b,n,t)=>()=>mk(g=>page(g,l,b,n,t),l,F),build=async a=>{const o=[];for(const m of a){o.push(m());await rest();}return o;};
  await rest();
  const genF=await build([side(false,'GÉNESIS 1',1,gen),side(false,'PROVERBIOS 3',611,prov),side(false,'ISAÍAS 55',703,isa),side(false,'S. MATEO 27',979,prev.slice(-P2*3,-P2*2)),side(false,'S. MATEO 27',981,prev.slice(-P2))]);
  const genB=await build([side(true,'GÉNESIS 1',2,gen.slice(P2)),side(true,'PROVERBIOS 3',612,prov.slice(P2)),side(true,'ISAÍAS 55',704,isa.slice(P2)),side(true,'S. MATEO 27',980,prev.slice(-P2*2,-P2))]);
  const texL=mk(g=>page(g,true,'S. MATEO 28',982,head3.slice(0,P2)),true,1.5);
  await rest();
  let hi=[500,1300];
  const texR=mk(g=>{hi=page(g,false,'S. MATEO 28',983,[...head3.slice(P2),...mision])||hi;},false,2);
  await rest();
  const texTitle=mk(g=>{paper(g,false);g.textAlign='center';g.fillStyle='#2b2320';g.font=`600 96px ${SERIF}`;g.fillText('SANTA',PW/2,480);g.fillText('BIBLIA',PW/2,590);
    g.fillStyle='#8a6a17';g.fillRect(PW/2-60,640,120,3);g.font=`italic 400 42px ${SERIF}`;g.fillStyle='#4a3424';g.fillText('Antiguo y Nuevo Testamento',PW/2,715);g.font=`400 32px ${SERIF}`;g.fillText('Reina-Valera',PW/2,PH-180);},true,F);

  await rest();
  /* cuero azul noche: poro fino en relieve */
  function grain(g,w,h,base,k){g.fillStyle=base;g.fillRect(0,0,w,h);
    for(let i=0;i<w*h/14;i++){g.fillStyle=rnd()<.5?`rgba(0,0,0,${.04+rnd()*.1*k})`:`rgba(255,255,255,${(.01+rnd()*.05)*k})`;g.beginPath();g.arc(rnd()*w,rnd()*h,1+rnd()*1.8,0,6.283);g.fill();}}
  const leatherMap=canvasTex(512,512,(g,w,h)=>grain(g,w,h,'#0d1740',.4)),leatherBump=canvasTex(512,512,(g,w,h)=>grain(g,w,h,'#808080',1),false);
  [leatherMap,leatherBump].forEach(t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);});
  function coverArt(g,gold,bump){const ink=bump?'#3a3a3a':gold;
    g.strokeStyle=ink;g.lineWidth=6;rr(g,74,74,PW-148,PH-148,40);g.stroke();g.lineWidth=2.5;rr(g,94,94,PW-188,PH-188,30);g.stroke();
    g.fillStyle=ink;g.fillRect(PW/2-13,290,26,300);g.fillRect(PW/2-98,380,196,26);
    g.textAlign='center';g.font=`600 88px ${SERIF}`;g.fillText('SANTA BIBLIA',PW/2,800);}
  await rest();
  const texCover=canvasTex(PW,PH,g=>{grain(g,PW,PH,'#0d1740',.4);const sh=g.createLinearGradient(0,0,PW,0);sh.addColorStop(0,'rgba(0,0,0,.55)');sh.addColorStop(.05,'rgba(0,0,0,.05)');sh.addColorStop(.075,'rgba(0,0,0,.35)');sh.addColorStop(.1,'rgba(0,0,0,0)');g.fillStyle=sh;g.fillRect(0,0,PW,PH);
    const gl=g.createLinearGradient(0,300,PW,1100);gl.addColorStop(0,'#f0d68a');gl.addColorStop(.45,'#b98d2e');gl.addColorStop(.6,'#f2dc98');gl.addColorStop(1,'#a87b22');coverArt(g,gl,false);});
  await rest();
  const bumpCover=canvasTex(PW,PH,g=>{grain(g,PW,PH,'#808080',1);coverArt(g,null,true);},false);
  /* cantos: cientos de hojas */
  const edge=(w,h,vert)=>canvasTex(w,h,g=>{g.fillStyle='#d9b566';g.fillRect(0,0,w,h);const n=vert?w:h;for(let i=0;i<n;i+=1+rnd()*2){g.fillStyle=rnd()<.6?`rgba(90,58,14,${.12+rnd()*.32})`:`rgba(255,240,200,${rnd()*.35})`;vert?g.fillRect(i,0,1,h):g.fillRect(0,i,w,1);}});
  const edgeFore=edge(128,64,true),edgeTop=edge(64,128,false);
  const shadowTex=canvasTex(256,256,g=>{g.shadowColor='#000';g.shadowBlur=34;g.shadowOffsetX=1000;g.fillStyle='#000';g.fillRect(48-1000,40,160,176);});

  await rest();
  const W=1.4,H=1.8,T=.44,C=.035,CW=W+.06,CH=H+.09,SEG=28,PWW=W-.02;
  const std=o=>new THREE.MeshStandardMaterial(o);
  const leather=std({map:leatherMap,bumpMap:leatherBump,bumpScale:.006,roughness:.78,envMapIntensity:.12});
  const eF=std({map:edgeFore,roughness:.45,metalness:.35,envMapIntensity:.6,side:THREE.DoubleSide}),eT=std({map:edgeTop,roughness:.45,metalness:.35,envMapIntensity:.6,side:THREE.DoubleSide}),pM=std({color:col(0xf4ead6),roughness:.95,side:THREE.DoubleSide});
  const pageM=(map,side)=>std({map,roughness:1,envMapIntensity:.25,side});
  const book=new THREE.Group(),inner=new THREE.Group();scene.add(book);book.add(inner);
  const mesh=(geo,mat,parent,cast=true)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;};
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.8,depthWrite:false}));
  shadow.position.set(.05,-.12,-(T/2+C)-.03);book.add(shadow);
  mesh(new THREE.BoxGeometry(CW,CH,C),leather,inner).position.set(CW/2,0,-T/2-C/2);
  const spine=mesh(new THREE.CylinderGeometry(.5,.5,CH,24,1,false,Math.PI,Math.PI),leather,inner);spine.scale.set(.09,1,T+2*C);

  /* perfil de un libro abierto: las hojas caen hacia el lomo y bajan suave hacia el borde */
  const prof=(u,c)=>lerp(1,1-.8*Math.exp(-u*9)-.14*u*u,c);
  const blockGeo=()=>new THREE.BoxGeometry(W,H,T/2,SEG,1,1);
  function shapeBlock(geo,s,c){const p=geo.attributes.position,b=geo.userData.b||(geo.userData.b=p.array.slice());
    for(let i=0;i<p.count;i++){const x=b[i*3]+W/2,top=b[i*3+2]>0;p.setX(i,x);p.setZ(i,s*(top?T/2*prof(x/W,c):0));}p.needsUpdate=true;geo.computeVertexNormals();}
  function shapePage(geo,s,c){const p=geo.attributes.position,b=geo.userData.b||(geo.userData.b=p.array.slice());
    for(let i=0;i<p.count;i++){const x=b[i*3]+PWW/2;p.setX(i,x);p.setZ(i,s*(T/2*prof(x/W,c)+.0012));}p.needsUpdate=true;geo.computeVertexNormals();}
  const bm=[eF,eF,eT,eT,pM,pM],planeG=()=>new THREE.PlaneGeometry(PWW,H-.02,SEG,1);
  const rB=mesh(blockGeo(),bm,inner);rB.position.z=-T/2;
  const rTop=mesh(planeG(),pageM(texR,THREE.FrontSide),inner,false);rTop.position.z=-T/2;
  const pivot=new THREE.Group();inner.add(pivot);
  const front=mesh(new THREE.BoxGeometry(CW,CH,C),[leather,leather,leather,leather,std({map:texCover,bumpMap:bumpCover,bumpScale:.008,roughness:.68,metalness:.1,envMapIntensity:.16}),leather],pivot);front.position.x=CW/2;
  const lB=mesh(blockGeo(),bm,pivot);lB.position.z=-C/2;
  const lTop=mesh(planeG(),pageM(texTitle,THREE.BackSide),pivot,false);lTop.position.z=-C/2;
  const ribbon=mesh(new THREE.PlaneGeometry(.055,.3),std({color:col(0x6e0c16),envMapIntensity:.1,roughness:.8,side:THREE.DoubleSide}),inner);ribbon.position.set(W*.3,-H/2-.11,-T/4);

  /* hojas que pasan: del perfil derecho al izquierdo, con la punta que se queda atrás */
  const pages=[];
  for(let k=0;k<N;k++){const geo=planeG(),grp=new THREE.Group();mesh(geo,pageM(genF[k],THREE.FrontSide),grp);mesh(geo,pageM(k===N-1?texL:genB[k],THREE.BackSide),grp);inner.add(grp);pages.push({grp,geo,key:''});}
  function bend(p,t,c){const k=t.toFixed(4)+c.toFixed(3);if(p.key===k)return;p.key=k;const pos=p.geo.attributes.position,ds=PWW/SEG,lag=-Math.sin(Math.PI*t)*1.05;let x=0,z=T/2*prof(0,c);
    for(let i=0;i<=SEG;i++){if(i>0){const u=(i-.5)/SEG,s=Math.atan((prof(u+.01,c)-prof(u-.01,c))*T/2/(.02*W)),f=lerp(s,Math.PI-s,t)+lag*u;x+=Math.cos(f)*ds;z+=Math.sin(f)*ds;}
      const floor=T/2*prof(Math.min(1,Math.abs(x)/W),c)+.0015;if(z<floor)z=floor; /* nunca se hunde en el bloque */
      pos.setX(i,x);pos.setZ(i,z);pos.setX(SEG+1+i,x);pos.setZ(SEG+1+i,z);}
    pos.needsUpdate=true;p.geo.computeVertexNormals();}
  let lastC=-1;
  function setOpen(o){const cov=sm(o/.32),c=cov*cov;pivot.rotation.y=-Math.PI*cov;pivot.position.z=lerp(T/2+C/2,-T/2-C/2,sm((cov-.25)/.75));
    if(Math.abs(c-lastC)>1e-4){lastC=c;shapeBlock(rB.geometry,1,c);shapePage(rTop.geometry,1,c);shapeBlock(lB.geometry,-1,c);shapePage(lTop.geometry,-1,c);}
    spine.scale.z=(T+2*C)*(1-.85*cov);spine.position.z=-(T/2+C/2)*cov;inner.position.x=-CW/2*(1-cov);
    shadow.scale.set(lerp(CW,2*CW,cov)*1.35,CH*1.3,1);
    pages.forEach((p,k)=>{const t=sm((o-.3-k*.115)/.24);bend(p,t,c);p.grp.visible=cov>.02;p.grp.position.z=-T/2+lerp(.003+.0022*(N-1-k),.003+.0022*k,t);});}

  /* encuadre: el libro vive entre el título y la referencia; luego la cámara va a la columna de 28:18-20 */
  let W0=1,H0=1,u=1,L={};
  function resize(){W0=sec.clientWidth;H0=sec.clientHeight;renderer.setSize(W0,H0,false);cam.aspect=W0/H0;cam.updateProjectionMatrix();
    u=H0/(24*Math.tan(15*Math.PI/180)); /* px por unidad */
    const s=sec.getBoundingClientRect().top,a=titleEl.getBoundingClientRect(),b=refEl.getBoundingClientRect(),nav=document.querySelector('nav').offsetHeight;
    const top=a.bottom-s+18,bot=b.top-s-18,h=bot-top;
    L.closed={s:Math.min(h/(CH+.6),W0*.66/CW)/u};L.closed.y=(top+bot)/2-.1*L.closed.s*u;
    L.open={s:Math.min(h/(CH+.62),W0*.95/(2*CW))/u};L.open.y=(top+bot)/2+.24*L.open.s*u;
    const cw=CWD/PW*PWW,hh=(hi[1]-hi[0])/PH*H,zt=nav+22,zh=bot-zt;
    L.zoom={s:Math.min(zh/hh,W0*.84/cw,900/PWW)/u,x:0,py:(.5-(hi[0]+hi[1])/2/PH)*H,y:zt+zh/2};
    /* si la hoja entera cabe, se centra la hoja; si no, la columna del pasaje */
    L.zoom.x=L.zoom.s*u*PWW<W0*.96?PWW/2:(X[1]+CWD/2)/PW*PWW;}
  resize();let lw=innerWidth;addEventListener('resize',()=>{if(innerWidth!==lw||!matchMedia('(pointer:coarse)').matches){lw=innerWidth;resize();}});
  const Y=px=>(H0/2-px)/u;
  const cur={e:0,o:0,z:0};let last=performance.now(),fresh=true,seen='';
  /* las texturas suben a la gráfica de una en una, para no trabar el scroll */
  const warm=[texR,texL,texCover,bumpCover,leatherMap,leatherBump,texTitle,...genF,...genB,edgeFore,edgeTop];
  function frame(now){requestAnimationFrame(frame);
    const r=sec.getBoundingClientRect(),away=r.bottom<0||r.top>innerHeight;
    if(away){if(warm.length){renderer.initTexture(warm.shift());if(!warm.length){setOpen(.5);renderer.render(scene,cam);}}fresh=true;return;}
    const dt=Math.min(.25,(now-last)/1000);last=now;const p=pin.progress;
    const tg={e:sm(1-r.top/innerHeight),o:p<.04?0:p<.46?(p-.04)/.42:p<.86?1:1-sm((p-.86)/.14),z:p<.46?0:p<.62?sm((p-.46)/.16):p<.82?1:1-sm((p-.82)/.08)};
    const k=reduce||fresh?1:1-Math.exp(-dt*8);for(const q in cur)cur[q]+=(tg[q]-cur[q])*k;fresh=false;
    /* quieta y abierta: no se vuelve a dibujar */
    const now3=[cur.e,cur.o,cur.z].map(v=>v.toFixed(4)).join()+W0+'x'+H0;if(now3===seen&&(reduce||cur.o>.34))return;seen=now3;
    const o=cl(cur.o),z=cl(cur.z),cov=sm(o/.32),t=now/1000,idle=reduce?0:1-cl(o*3);
    const s0=lerp(L.closed.s,L.open.s,cov),y0=lerp(L.closed.y,L.open.y,cov),s=s0*Math.pow(L.zoom.s/s0,z),rx=lerp(-.3,-.05,z);
    book.scale.setScalar(s);book.rotation.set(rx+Math.sin(t*.8)*.012*idle,lerp(-.7,-.12*(1-cov),cur.e)+Math.sin(t*.6)*.05*idle,0);
    /* el texto de la misión viaja de su sitio en la hoja al centro de la pantalla */
    const px=L.zoom.x,py=L.zoom.py*Math.cos(rx);
    book.position.set(lerp(px*s0,0,z)-px*s,lerp(Y(y0)+py*s0,Y(L.zoom.y),z)-py*s-(1-cur.e)*1.6+Math.sin(t*1.1)*.03*idle,0);
    const op=1-cl(z*2.5);titleEl.style.opacity=op;titleEl.style.visibility=op?'':'hidden';refEl.classList.toggle('on',z>.5);
    setOpen(o);renderer.render(scene,cam);}
  requestAnimationFrame(frame);
}
}
