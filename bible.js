/* Biblia 3D (Three.js r128 + GSAP ScrollTrigger), solo en la sección data-b="verse".
   La sección se fija y la Biblia sube, se abre en Mateo 28:18-20 y se cierra.
   Cuero con grano, filos dorados con líneas de página, reflejos de estudio y sombra de contacto.
   Una sección con data-hz pasa sus paneles de lado al hacer scroll (solo escritorio). */
{
const VERSE={book:'SAN MATEO',chapter:28,pages:[1004,1005],title:'La resurrección',rightTitle:'La gran comisión',
  left:[[5,'Mas el ángel, respondiendo, dijo a las mujeres: No temáis vosotras; porque yo sé que buscáis a Jesús, el que fue crucificado.'],[6,'No está aquí, pues ha resucitado, como dijo. Venid, ved el lugar donde fue puesto el Señor.'],[7,'E id pronto y decid a sus discípulos que ha resucitado de los muertos, y he aquí va delante de vosotros a Galilea; allí le veréis. He aquí, os lo he dicho.'],[8,'Entonces ellas, saliendo del sepulcro con temor y gran gozo, fueron corriendo a dar las nuevas a sus discípulos.'],[9,'Y mientras iban a dar las nuevas a los discípulos, he aquí, Jesús les salió al encuentro, diciendo: ¡Salve! Y ellas, acercándose, abrazaron sus pies, y le adoraron.'],[10,'Entonces Jesús les dijo: No temáis; id, dad las nuevas a mis hermanos, para que vayan a Galilea, y allí me verán.']],
  right:[[16,'Pero los once discípulos se fueron a Galilea, al monte donde Jesús les había ordenado.'],[17,'Y cuando le vieron, le adoraron; pero algunos dudaban.'],[18,'Y Jesús se acercó y les habló diciendo: Toda potestad me es dada en el cielo y en la tierra.',true],[19,'Por tanto, id, y haced discípulos a todas las naciones, bautizándolos en el nombre del Padre, y del Hijo, y del Espíritu Santo;',true],[20,'enseñándoles que guarden todas las cosas que os he mandado; y he aquí yo estoy con vosotros todos los días, hasta el fin del mundo. Amén.',true]],
  note:'Mateo 28:18-20 · nuestra misión'};

const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const cl=v=>Math.min(1,Math.max(0,v)),sm=v=>{v=cl(v);return v*v*(3-2*v)},lerp=(a,b,t)=>a+(b-a)*t;
const sec=document.querySelector('[data-b="verse"]');
let pin=null;

/* 1 · scroll choreography, in page order */
if(window.gsap&&window.ScrollTrigger){
  gsap.registerPlugin(ScrollTrigger);
  const wide=innerWidth>=760;
  document.querySelectorAll('[data-b="verse"],[data-hz]').forEach(s=>{
    if(s===sec){pin=ScrollTrigger.create({trigger:s,start:'top top',end:'+=240%',pin:true});
      /* el espacio del pin toma el fondo de la sección: si la pantalla es más alta que 100svh (móvil sin barra) no queda una franja clara */
      const sp=s.parentElement;if(sp&&sp.classList.contains('pin-spacer'))sp.style.background=getComputedStyle(s).backgroundColor;}
    else if(wide&&!reduce){
      const tr=s.querySelector('.hz-track');s.classList.add('hz-on');
      gsap.to(tr,{x:()=>-(tr.scrollWidth-innerWidth),ease:'none',scrollTrigger:{trigger:s,start:'top top',pin:true,scrub:.6,end:()=>'+='+(tr.scrollWidth-innerWidth),invalidateOnRefresh:true}});
    }
  });
  /* en móvil la barra del navegador cambia el alto al hacer scroll: recalcular solo si cambia el ancho, para que el pin no salte */
  let lastW=innerWidth;addEventListener('resize',()=>{if(innerWidth!==lastW){lastW=innerWidth;ScrollTrigger.refresh();}});
}

/* 2 · the book */
if(window.THREE&&sec&&pin){
  const fonts=document.fonts?Promise.race([Promise.all(['400 40px "EB Garamond"','italic 400 40px "EB Garamond"','600 40px "EB Garamond"'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,2500))]):Promise.resolve();
  fonts.then(start,start);
}

function start(){
  const canvas=document.getElementById('bible');
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputEncoding=THREE.sRGBEncoding;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(30,1,.1,100);cam.position.set(0,0,12);

  /* studio reflections: a dim room with two softboxes, baked into an environment map */
  {const room=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer);
    room.add(new THREE.Mesh(new THREE.BoxGeometry(20,20,20),new THREE.MeshBasicMaterial({color:0x2a2d33,side:THREE.BackSide})));
    const soft=(w,h,x,y,z,k)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(k,k*.96,k*.9),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);room.add(m);};
    soft(8,5,-5,7,6,5);soft(3,9,8,1,3,2.2);soft(14,2,0,-9,0,.6);
    scene.environment=pm.fromScene(room,.04).texture;pm.dispose();}
  scene.add(new THREE.HemisphereLight(0xfff8ee,0x4a4c52,.55));
  const key=new THREE.DirectionalLight(0xfff4e6,1.2);key.position.set(-4,6,9);scene.add(key);
  const rim=new THREE.DirectionalLight(0xc9d1f0,.5);rim.position.set(6,-2,-3);scene.add(rim);

  const aniso=renderer.capabilities.getMaxAnisotropy(),SERIF='"EB Garamond", Georgia, serif',PW=1024,PH=1464;
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  function canvasTex(w,h,draw,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);if(srgb)t.encoding=THREE.sRGBEncoding;t.anisotropy=aniso;return t;}
  function mk(draw,mirror){const t=canvasTex(PW,PH,draw);if(mirror){t.wrapS=THREE.RepeatWrapping;t.repeat.x=-1;}return t;}
  function paper(g,spineLeft){g.fillStyle='#f7f0e1';g.fillRect(0,0,PW,PH);
    for(let i=0;i<5000;i++){g.fillStyle=`rgba(120,90,50,${.02+rnd()*.04})`;g.fillRect(rnd()*PW,rnd()*PH,1+rnd()*2,1+rnd()*2);}
    const gr=g.createLinearGradient(spineLeft?0:PW,0,spineLeft?150:PW-150,0);
    gr.addColorStop(0,'rgba(90,60,30,.32)');gr.addColorStop(.35,'rgba(90,60,30,.1)');gr.addColorStop(1,'rgba(90,60,30,0)');g.fillStyle=gr;g.fillRect(0,0,PW,PH);}
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
  function head(g,left,txt,num){g.fillStyle='#7a5a3e';g.font=`600 30px ${SERIF}`;g.textAlign=left?'left':'right';g.fillText(txt,left?96:PW-96,96);
    g.fillStyle='rgba(122,90,62,.45)';g.fillRect(96,116,PW-192,2);g.textAlign='center';g.font=`400 28px ${SERIF}`;g.fillStyle='#7a5a3e';g.fillText(String(num),PW/2,PH-70);g.textAlign='left';}
  function title(g,t){g.font=`italic 400 40px ${SERIF}`;g.fillStyle='#4a3424';g.textAlign='center';g.fillText(t,PW/2,196);g.textAlign='left';}
  function rich(g,verses,x,y,maxW,size,lh){const words=[];verses.forEach(([n,t,hl])=>{words.push({t:String(n),n:1,hl});t.split(' ').forEach(w=>w&&words.push({t:w,hl}));});
    const font=w=>w.n?`700 ${Math.round(size*.58)}px ${SERIF}`:`${w.hl?500:400} ${size}px ${SERIF}`;const sp=size*.27,lines=[[]];let lw=0;
    words.forEach(w=>{g.font=font(w);w.w=g.measureText(w.t).width;let cur=lines[lines.length-1];const gap=cur.length?(w.n?sp*1.6:sp):0;
      if(lw+gap+w.w>maxW&&cur.length){lines.push(cur=[]);lw=0;}w.x=x+lw+(cur.length?(w.n?sp*1.6:sp):0);lw=w.x-x+w.w;cur.push(w);});
    lines.forEach((ln,i)=>{const by=y+i*lh;let s=null;
      ln.forEach((w,j)=>{if(!w.hl)return;if(s===null)s=w.x;const nx=ln[j+1];if(!nx||!nx.hl){g.fillStyle='rgba(217,169,54,.26)';rr(g,s-10,by-size*.86,w.x+w.w-s+20,size*1.16,10);g.fill();s=null;}});
      ln.forEach(w=>{g.font=font(w);g.fillStyle=w.n?(w.hl?'#1b2f86':'#8a6a17'):(w.hl?'#14214f':'#2b2320');g.fillText(w.t,w.x,w.n?by-size*.36:by);});});
    return y+lines.length*lh;}
  const texL=mk(g=>{paper(g,false);head(g,true,`${VERSE.book} ${VERSE.chapter}`,VERSE.pages[0]);title(g,VERSE.title);rich(g,VERSE.left,96,260,PW-192,41,60);},true);
  const texR=mk(g=>{paper(g,true);head(g,false,`${VERSE.book} ${VERSE.chapter}`,VERSE.pages[1]);title(g,VERSE.rightTitle);
    const end=rich(g,VERSE.right,96,262,PW-192,43,64),y=Math.max(end+50,PH-290);
    g.fillStyle='rgba(122,90,62,.35)';g.fillRect(96,y,PW-192,2);
    g.fillStyle='#4a3424';g.font=`italic 400 34px ${SERIF}`;g.textAlign='center';g.fillText(VERSE.note,PW/2,y+70);g.textAlign='left';});
  const BOOKS=['GÉNESIS','ÉXODO','SALMOS','PROVERBIOS','ISAÍAS','MATEO','MARCOS','LUCAS','HECHOS','ROMANOS'];
  function filler(g,left,label,num){paper(g,!left);head(g,left,label,num);let y=180;const x0=96,x1=PW-96;
    while(y<PH-140){if(rnd()<.1){y+=24;g.fillStyle='rgba(80,55,30,.45)';g.fillRect(PW/2-150,y-14,300,12);y+=46;continue;}
      let x=x0;if(rnd()<.18){g.fillStyle='rgba(138,106,23,.6)';g.fillRect(x,y-18,16,12);x+=26;}
      const end=rnd()<.14?x0+(x1-x0)*(.3+rnd()*.5):x1;g.fillStyle='rgba(43,35,32,.34)';
      while(x<end-20){const w=Math.min(30+rnd()*90,end-x);g.fillRect(x,y-11,w,10);x+=w+14;}y+=34;}}
  const N=7,genF=[],genB=[];
  for(let k=0;k<N;k++){const b=BOOKS[k%BOOKS.length];genF.push(mk(g=>filler(g,false,b,200+k*140)));genB.push(mk(g=>filler(g,true,b,201+k*140),true));}
  const texTitle=mk(g=>{paper(g,false);g.textAlign='center';g.fillStyle='#2b2320';g.font=`600 92px ${SERIF}`;g.fillText('SANTA',PW/2,560);g.fillText('BIBLIA',PW/2,670);
    g.font=`italic 400 40px ${SERIF}`;g.fillStyle='#7a5a3e';g.fillText('Antiguo y Nuevo Testamento',PW/2,760);g.font=`400 30px ${SERIF}`;g.fillText('Reina-Valera 1960',PW/2,PH-180);});

  /* leather: pebbled grain as colour variation and as a bump map */
  function grain(g,w,h,base){g.fillStyle=base;g.fillRect(0,0,w,h);
    for(let i=0;i<w*h/9;i++){const v=rnd();g.fillStyle=v<.5?`rgba(0,0,0,${.05+rnd()*.1})`:`rgba(255,255,255,${.015+rnd()*.03})`;const r=1+rnd()*2.2;g.beginPath();g.arc(rnd()*w,rnd()*h,r,0,6.283);g.fill();}}
  const leatherMap=canvasTex(512,512,(g,w,h)=>grain(g,w,h,'#0a1846'));
  const leatherBump=canvasTex(512,512,(g,w,h)=>grain(g,w,h,'#808080'),false);
  [leatherMap,leatherBump].forEach(t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);});
  /* cover art: debossed frame and cross in gold leaf, drawn twice (colour + bump) */
  function coverArt(g,gold,bump){const ink=bump?'#3a3a3a':gold;
    g.strokeStyle=ink;g.lineWidth=7;rr(g,74,74,PW-148,PH-148,44);g.stroke();g.lineWidth=2.5;rr(g,96,96,PW-192,PH-192,32);g.stroke();
    g.fillStyle=ink;g.fillRect(PW/2-15,330,30,300);g.fillRect(PW/2-104,420,208,30);
    g.textAlign='center';g.font=`600 84px ${SERIF}`;g.fillText('SANTA BIBLIA',PW/2,860);
    g.font=`italic 400 36px ${SERIF}`;g.fillText('Oasis de Bendición II',PW/2,PH-176);}
  const texCover=canvasTex(PW,PH,g=>{grain(g,PW,PH,'#0a1846');const sh=g.createLinearGradient(0,0,PW,0);sh.addColorStop(0,'rgba(0,0,0,.4)');sh.addColorStop(.07,'rgba(0,0,0,0)');g.fillStyle=sh;g.fillRect(0,0,PW,PH);
    const gl=g.createLinearGradient(0,300,0,900);gl.addColorStop(0,'#e7c66e');gl.addColorStop(.5,'#b98d2e');gl.addColorStop(1,'#e0bb5c');coverArt(g,gl,false);});
  const bumpCover=canvasTex(PW,PH,g=>{grain(g,PW,PH,'#808080');coverArt(g,null,true);},false);
  const texEnd=canvasTex(PW,PH,g=>{g.fillStyle='#16204a';g.fillRect(0,0,PW,PH);g.strokeStyle='rgba(217,169,54,.18)';g.lineWidth=3;
    for(let y=60;y<PH;y+=60){g.beginPath();for(let x=0;x<=PW;x+=16)g.lineTo(x,y+Math.sin(x/70+y)*10);g.stroke();}});
  /* gilt page edges: gold with hundreds of fine page lines */
  const edgeU=canvasTex(512,64,(g,w,h)=>{g.fillStyle='#c99a3c';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=2+rnd()*2){g.fillStyle=`rgba(70,45,10,${.15+rnd()*.3})`;g.fillRect(x,0,1,h);}});
  const edgeV=edgeU.clone();edgeV.needsUpdate=true;edgeV.center.set(.5,.5);edgeV.rotation=Math.PI/2;

  /* soft contact shadow */
  const shadowTex=canvasTex(256,256,g=>{g.shadowColor='rgba(0,0,0,1)';g.shadowBlur=34;g.shadowOffsetX=1000;g.fillStyle='#000';g.fillRect(48-1000,40,160,176);});

  const W=1.4,H=2,T=.3,C=.045,CW=W+.07,CH=H+.09;
  const leather=new THREE.MeshStandardMaterial({map:leatherMap,bumpMap:leatherBump,bumpScale:.012,roughness:.62,metalness:0,envMapIntensity:.3});
  const goldU=new THREE.MeshStandardMaterial({map:edgeU,roughness:.32,metalness:.85,envMapIntensity:1.2});
  const goldV=new THREE.MeshStandardMaterial({map:edgeV,roughness:.32,metalness:.85,envMapIntensity:1.2});
  const paperM=new THREE.MeshStandardMaterial({color:0xf4ead6,roughness:.95});
  const pageM=map=>new THREE.MeshStandardMaterial({map,roughness:.92,envMapIntensity:.35});
  const book=new THREE.Group(),inner=new THREE.Group();scene.add(book);book.add(inner);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.75,depthWrite:false}));
  shadow.position.set(.06,-.1,-(T/2+C)-.03);book.add(shadow);
  const back=new THREE.Mesh(new THREE.BoxGeometry(CW,CH,C),leather);back.position.set(CW/2,0,-T/2-C/2);inner.add(back);
  const spine=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,CH,24,1,false,Math.PI,Math.PI),leather);spine.scale.set(.09,1,T+2*C);spine.position.x=0;inner.add(spine);
  const blockGeo=new THREE.BoxGeometry(W,H,T/2);blockGeo.translate(0,0,T/4);const bm=[goldU,goldU,goldV,goldV,paperM,paperM];
  const rB=new THREE.Mesh(blockGeo,bm);rB.position.set(W/2,0,-T/2);inner.add(rB);
  const pg=new THREE.PlaneGeometry(W-.02,H-.03);
  const rTop=new THREE.Mesh(pg,pageM(texR));rTop.position.set(W/2,0,.0006);inner.add(rTop);
  const pivot=new THREE.Group();inner.add(pivot);
  const front=new THREE.Mesh(new THREE.BoxGeometry(CW,CH,C),[leather,leather,leather,leather,
    new THREE.MeshStandardMaterial({map:texCover,bumpMap:bumpCover,bumpScale:.02,roughness:.55,metalness:.1,envMapIntensity:.45}),
    new THREE.MeshStandardMaterial({map:texEnd,roughness:.8})]);
  front.position.x=CW/2;pivot.add(front);
  const lB=new THREE.Mesh(blockGeo,bm);lB.position.set(W/2,0,-C/2-T/2);pivot.add(lB);
  const lTop=new THREE.Mesh(pg,pageM(texTitle));lTop.rotation.y=Math.PI;lTop.position.set(W/2,0,-C/2-T/2-.0006);pivot.add(lTop);
  const ribbon=new THREE.Mesh(new THREE.PlaneGeometry(.06,.62),new THREE.MeshStandardMaterial({color:0x5e0f16,roughness:.5,metalness:.05,side:THREE.DoubleSide}));ribbon.position.set(W*.64,-H/2-.24,.001);inner.add(ribbon);
  const SEG=24,PWW=W-.02,pages=[];
  for(let k=0;k<N;k++){const geo=new THREE.PlaneGeometry(PWW,H-.03,SEG,1);geo.translate(PWW/2,0,0);const grp=new THREE.Group();
    const f=pageM(genF[k]);f.side=THREE.FrontSide;const b=pageM(k===N-1?texL:genB[k]);b.side=THREE.BackSide;
    grp.add(new THREE.Mesh(geo,f));grp.add(new THREE.Mesh(geo,b));inner.add(grp);pages.push({grp,geo,a:-1});}
  function bend(p,a){if(Math.abs(p.a-a)<1e-4)return;p.a=a;const pos=p.geo.attributes.position,ds=PWW/SEG,curl=-Math.sin(a)*.6;let x=0,z=0;
    for(let i=0;i<=SEG;i++){if(i>0){const f=a+curl*((i-.5)/SEG);x+=Math.cos(f)*ds;z+=Math.sin(f)*ds;}pos.setX(i,x);pos.setZ(i,z);pos.setX(SEG+1+i,x);pos.setZ(SEG+1+i,z);}
    pos.needsUpdate=true;p.geo.computeVertexNormals();}
  function setOpen(o){const cov=sm(o/.34);pivot.rotation.y=-Math.PI*cov;pivot.position.z=lerp(T/2+C/2,-T/2-C/2,sm((cov-.25)/.75));
    spine.scale.z=(T+2*C)*(1-.85*cov);spine.position.z=-(T/2+C/2)*cov;inner.position.x=-CW/2*(1-cov);ribbon.visible=cov<.98;
    shadow.scale.set(lerp(CW,2*CW,cov)*1.35,CH*1.3,1);
    pages.forEach((p,k)=>{const t=sm((o-.36-k*.075)/.16);bend(p,Math.PI*t);p.grp.visible=cov>.001||k===0;p.grp.position.z=lerp(.002+.0018*(N-1-k),.002+.0018*k,t);});}

  let hw=1,hh=1,mob=false,fit=1,yRest=.02;
  /* en móvil el libro va en el hueco entre el título y el versículo, sin taparlos */
  const secTitle=sec.querySelector('h2'),secQuote=sec.querySelector('blockquote');
  function resize(){const w=sec.clientWidth,h=sec.clientHeight;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
    hh=12*Math.tan(15*Math.PI/180);hw=hh*cam.aspect;mob=w<760;fit=Math.min(1.3,(2*hw*.94)/(2*CW+.1),(2*hh*(mob?.5:.62))/CH);
    yRest=mob?.06:.02;
    if(mob&&secTitle&&secQuote){const sr=sec.getBoundingClientRect(),px=2*hh/h,gap=Math.max(12,h*.02),
      top=secTitle.getBoundingClientRect().bottom-sr.top+gap,bot=secQuote.parentElement.getBoundingClientRect().top-sr.top-gap;
      /* alto real del libro abierto: la tapa más la hoja que se levanta al pasar (≈.35) y la sombra (≈.1) */
      const room=Math.max(40,bot-top)*px;fit=Math.min(fit,room/(CH*1.45));
      yRest=((h/2-(top+bot)/2)*px-.15*CH*fit)/hh;}}
  resize();addEventListener('resize',resize);if(document.fonts)document.fonts.ready.then(resize);
  const cur={y:-1,ry:-.6,o:0};let last=performance.now();
  function frame(now){requestAnimationFrame(frame);
    const r=sec.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;
    const dt=Math.min(.05,(now-last)/1000);last=now;
    const enter=sm(1-r.top/innerHeight),pp=pin.progress;
    const tg={y:lerp(-1.1,yRest,enter),ry:lerp(-.6,0,enter),
      o:pp<.06?0:pp<.5?sm((pp-.06)/.44):pp<.8?1:1-sm((pp-.8)/.2)};
    const k=reduce?1:1-Math.exp(-dt*6);cur.y+=(tg.y-cur.y)*k;cur.ry+=(tg.ry-cur.ry)*k;cur.o+=(tg.o-cur.o)*(reduce?1:1-Math.exp(-dt*7));
    const t=now/1000,closed=reduce?0:1-cl(cur.o*3);
    book.position.set(0,cur.y*hh+Math.sin(t*1.1)*.03*closed,0);book.scale.setScalar(fit*(.82+.18*cl(cur.o*2)));
    book.rotation.set(-.3+Math.sin(t*.8)*.015*closed,cur.ry,0);
    setOpen(cl(cur.o));renderer.render(scene,cam);}
  requestAnimationFrame(frame);
}
}
