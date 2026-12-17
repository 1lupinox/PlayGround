(() => {
  'use strict';
  const canvas = document.getElementById('scene');
  let ctx = canvas.getContext('2d');
  const feed = document.getElementById('feed');
  const fctx = feed.getContext('2d');
  const $ = id => document.getElementById(id);
  const ui = { clock:$('clock'), power:$('powerText'), powerFill:$('powerFill'), timeFill:$('timeFill'), status:$('statusText'), usage:$('usageBars'), location:$('locationText'), warning:$('warning'), panel:$('cameraPanel'), camName:$('feedName'), camTime:$('feedTime'), camNote:$('camNote'), monitorState:$('monitorState'), flashState:$('flashState'), doorState:$('doorState') };
  const CAMS = [
    ['CAM 01 · RECEPCIÓN','Recepción · sin movimiento'],['CAM 02 · ALMACÉN','Almacén · luces defectuosas'],['CAM 03 · PASILLO ESTE','Pasillo este · eco detectado'],['CAM 04 · COMEDOR','Comedor · mesas vacías'],['CAM 05 · ESCENARIO','Escenario · telón cerrado']
  ];
  const game = { running:false, over:false, won:false, elapsed:0, duration:150, power:100, monster:0, cam:0, monitor:false, flashlight:false, door:false, nextMove:8, moveAt:8, lastTime:0, warningUntil:0, powerOut:false, audio:false, audioCtx:null, drone:null, mouseX:0, shake:0, flicker:0 };
  let W=1000,H=600,dpr=1,lastFrame=0;
  const rand=(a,b)=>a+Math.random()*(b-a), clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

  function resize(){
    const r=canvas.getBoundingClientRect(); dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(r.width*dpr); canvas.height=Math.round(r.height*dpr);
    W=r.width; H=r.height;
    ctx.setTransform(canvas.width/1000,0,0,canvas.height/600,0,0);
  }
  window.addEventListener('resize',resize); resize();
  function polygon(points,fill,stroke=null,lineWidth=1){ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth;ctx.stroke()}}
  function rect(x,y,w,h,fill,stroke=null){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.strokeRect(x,y,w,h)}}
  function line(x1,y1,x2,y2,color,width=1){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  function gradient(y1,y2,stops){const g=ctx.createLinearGradient(0,y1,0,y2);for(const [p,c] of stops)g.addColorStop(p,c);return g}
  function glow(x,y,r,color){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}

  function drawRoom(t, view='office', light=false, danger=0){
    const shift=game.mouseX*10;
    const center=500+shift;
    const camDark=view!=='office';
    const ambient=game.powerOut?0.12:(light?1:1);
    let wall='#1b2525',floor='#111818',trim='#35403c';
    if(view==='storage'){wall='#242522';floor='#1b1b18';trim='#4c473b'}
    if(view==='dining'){wall='#24201f';floor='#191516';trim='#463332'}
    if(view==='stage'){wall='#211a20';floor='#181317';trim='#49333e'}
    if(view==='hall'){wall='#192321';floor='#101817';trim='#34453c'}
    // Exterior darkness and architectural shell
    rect(0,0,1000,600,gradient(0,600,[[0,'#080d0f'],[.47,'#17201f'],[1,'#080c0e']]));
    polygon([[0,0],[1000,0],[660,202],[340,202]],camDark?'#10191a':'#151d1e');
    polygon([[0,0],[340,202],[340,498],[0,600]],wall);
    polygon([[1000,0],[660,202],[660,498],[1000,600]],wall);
    polygon([[0,600],[340,498],[660,498],[1000,600]],floor);
    // wall seams and floor geometry
    for(let i=1;i<7;i++){const x=i*150;line(x,0,500+(x-500)*.32,202,'rgba(167,189,174,.055)',1)}
    for(let i=0;i<5;i++){const f=(i+1)/6;line(0,600-f*102,340+(500-340)*f,498,'rgba(170,186,173,.075)');line(1000,600-f*102,660-(660-500)*f,498,'rgba(170,186,173,.06)')}
    line(0,494,340,425,'rgba(130,152,138,.12)',2);line(1000,494,660,425,'rgba(130,152,138,.12)',2);
    // far room opening / camera-specific scenery
    if(view==='office'||view==='hall'){
      polygon([[360,221],[640,221],[640,499],[360,499]],'#060a0b','#65716a',2);
      polygon([[372,232],[628,232],[628,488],[372,488]],gradient(230,488,[[0,'#121b1a'],[1,'#030607']]));
      // corridor panels receding to a single vanishing point
      for(let i=0;i<5;i++){
        const k=i/5, k2=(i+1)/5, yTop=239+k*57, yBot=487-k*22;
        line(379+k*28,yTop,621-k*28,yTop,'rgba(162,186,167,.11)');
        if(i<4){line(386+k*25,yTop,386+k2*25,yTop+57,'rgba(140,167,151,.14)');line(614-k*25,yTop,614-k2*25,yTop+57,'rgba(140,167,151,.11)')}
        line(386+k*25,yBot,614-k*25,yBot,'rgba(160,177,163,.08)');
      }
      polygon([[430,489],[570,489],[532,276],[468,276]],'rgba(125,151,134,.06)');
      rect(487,244,26,10,'#4e4b38');glow(center,251,48,'rgba(221,191,119,.08)');
      // corridor exit sign
      rect(454,259,92,16,'#18251d','#3d5646');ctx.fillStyle='#a1c9a9';ctx.font='8px monospace';ctx.textAlign='center';ctx.fillText('SALIDA',500,270);
      if(view==='office'){
        // wall sconces
        rect(295,278,18,53,'#262d28','#48534a');glow(304,302,40,'rgba(218,175,104,.09)');
        rect(687,278,18,53,'#242b27','#424b43');glow(696,302,35,'rgba(194,146,91,.07)');
        // left wall bulletin and right clock
        rect(84,205,129,111,'#111817','#465149');rect(92,214,112,92,'#18201d');
        ctx.fillStyle='#aeb8a9';ctx.font='9px monospace';ctx.textAlign='left';ctx.fillText('REGLAS DEL LOCAL',102,235);
        line(102,248,190,248,'#626b5c');line(102,260,184,260,'#424e45');line(102,273,190,273,'#424e45');line(102,286,169,286,'#424e45');
        // analog clock
        ctx.beginPath();ctx.arc(822,251,31,0,Math.PI*2);ctx.fillStyle='#101615';ctx.fill();ctx.strokeStyle='#65756b';ctx.lineWidth=2;ctx.stroke();
        for(let i=0;i<12;i++){const a=i*Math.PI/6;line(822+Math.sin(a)*23,251-Math.cos(a)*23,822+Math.sin(a)*27,251-Math.cos(a)*27,'#87958a',1)}
        line(822,251,822+Math.sin(t*.05)*15,251-Math.cos(t*.05)*15,'#e1c58f',2);line(822,251,822+Math.sin(t*.11)*21,251-Math.cos(t*.11)*21,'#d7e3d8',1);
        // desk foreground
        polygon([[125,492],[875,492],[1000,600],[0,600]],gradient(485,600,[[0,'#252621'],[.4,'#191a17'],[1,'#0e1110']]),'#39413a',2);
        polygon([[82,518],[908,518],[1000,567],[0,567]],'#202321','#4b5148',1);
        // paperwork, mug, desk phone
        polygon([[266,477],[385,474],[407,492],[278,496]],'#b2a68a');line(282,482,376,480,'#77715f');line(290,488,370,486,'#77715f');
        rect(704,462,63,32,'#1a201e','#555e52');rect(709,466,52,17,'#24332e');ctx.fillStyle='#b4c5a5';ctx.font='8px monospace';ctx.fillText('02:47',735,478);
        ctx.beginPath();ctx.ellipse(489,486,20,11,0,0,Math.PI*2);ctx.fillStyle='#111816';ctx.fill();ctx.strokeStyle='#5e6459';ctx.stroke();rect(475,464,27,23,'#212a26','#566054');
        // desk front lip and chair silhouette
        polygon([[0,568],[1000,568],[1000,600],[0,600]],'#111615','#343a34',1);
      }
    } else if(view==='storage'){
      // aisle with boxes and a looming shelving silhouette
      polygon([[320,190],[680,190],[680,495],[320,495]],'#101514');
      for(let row=0;row<3;row++){const y=246+row*75;line(328,y,672,y,'#55584a',4);for(let col=0;col<3;col++){const x=355+col*94+row*7;rect(x,y-48,62,43,['#4a4030','#383e32','#514435'][(row+col)%3],'#76694e');line(x+8,y-35,x+52,y-35,'rgba(220,193,142,.15)')}}
      if(game.monster>=1&&game.monster<4) drawMonster(495,394,0.65+game.monster*.06,t,true);
    } else if(view==='dining'){
      rect(375,203,250,284,'#191515','#4e403a');for(let i=0;i<3;i++){rect(390+i*75,231,54,34,'#3b2a28','#6b4c40');}
      for(let i=0;i<4;i++){const x=385+i*70;polygon([[x,375],[x+54,375],[x+72,414],[x-8,414]],'#433b32','#746653');line(x,414,x-4,478,'#5b5144',5);line(x+63,414,x+68,478,'#5b5144',5)}
      if(game.monster>=1&&game.monster<4)drawMonster(520,397,.73,t,true);
    } else if(view==='stage'){
      polygon([[320,190],[680,190],[680,499],[320,499]],'#171015');
      for(let i=0;i<9;i++){const x=330+i*38;line(x,194,x,483,i%2?'#603b45':'#38262f',15)}
      rect(455,227,90,29,'#25161a','#68474a');ctx.fillStyle='#ceaaa0';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText('FELIZ CUMPLEAÑOS',500,245);
      if(game.monster>=1)drawMonster(500,400,.9,t,true);
    }
    // monitor noise and power-out light loss
    if(game.powerOut&&!camDark){rect(0,0,1000,600,'rgba(0,0,0,.57)');glow(500,300,240,'rgba(30,46,43,.13)')}
    if(view==='office'&&game.door){
      // steel security shutter descending in the doorway
      const d=game.door?1:0;
      polygon([[352,205],[648,205],[648,205+299*d],[352,205+299*d]],gradient(205,504,[[0,'#283132'],[.5,'#182020'],[1,'#303a37']]),'#a05b50',2);
      for(let y=214;y<205+299*d;y+=16)line(358,y,642,y,'rgba(163,180,167,.24)',2);
      rect(482,393,36,23,'#201e19','#856650');glow(500,404,24,'rgba(229,91,67,.18)');
      ctx.fillStyle='#de7862';ctx.font='7px monospace';ctx.textAlign='center';ctx.fillText('CERRADA',500,408);
    }
    // monster in hallway, hidden unless near or illuminated
    if(view==='office'&&game.monster>=2&&!game.door){
      const level=game.monster;
      if(light||level>=4){const x=500+(level===4?rand(-2,2):0), y=408-(level-2)*22, s=.36+(level-2)*.19;drawMonster(x,y,s,t,false)}
      else if(level>=3){glow(490,357,44,'rgba(221,54,48,.12)');glow(510,357,44,'rgba(221,54,48,.12)');ctx.fillStyle='#f45d4e';ctx.shadowColor='#f45d4e';ctx.shadowBlur=15;ctx.beginPath();ctx.ellipse(490,357,2.4,1.5,0,0,Math.PI*2);ctx.ellipse(510,357,2.4,1.5,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
    }
    if(view==='hall'&&game.monster>=2)drawMonster(500,412,.7,t,true);
    // player's flashlight cone
    if(view==='office'&&light&&!game.door){const cx=500+shift;const cone=ctx.createRadialGradient(cx,340,18,cx,340,330);cone.addColorStop(0,'rgba(222,231,196,.23)');cone.addColorStop(.52,'rgba(207,227,197,.10)');cone.addColorStop(1,'rgba(212,224,193,0)');ctx.fillStyle=cone;ctx.beginPath();ctx.moveTo(cx-10,315);ctx.lineTo(cx-300,535);ctx.lineTo(cx+300,535);ctx.closePath();ctx.fill();}
    // camera noise, low light, grime overlay
    const v=ctx.createRadialGradient(500,320,100,500,310,620);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,camDark?'rgba(0,0,0,.78)':'rgba(0,0,0,.66)');ctx.fillStyle=v;ctx.fillRect(0,0,1000,600);
    if(camDark){rect(0,0,1000,600,'rgba(0,0,0,.14)')}
    // ambient film scratches
    ctx.globalAlpha=.12;for(let i=0;i<22;i++){let x=(i*173+Math.floor(t*13)%1000)%1000,y=(i*89+Math.floor(t*4)%600)%600;line(x,y,x+rand(2,12),y, '#b8cdb8',.5)}ctx.globalAlpha=1;
  }
  function drawMonster(x,foot,size,t,feedMode){
    ctx.save();ctx.translate(x,foot);ctx.scale(size,size);
    const sway=Math.sin(t*2.7)*1.8;
    // long, crooked body
    polygon([[-65,-6],[-57,-97],[-38,-128],[-19,-138],[17,-136],[42,-121],[61,-67],[72,-6],[43,0],[30,-55],[24,-83],[17,-18],[-18,-14],[-29,-71],[-42,-17],[-53,1]],gradient(-140,4,[[0,'#41483a'],[.28,'#242b25'],[1,'#111614']]),'#687260',2);
    // ragged shoulder plates
    polygon([[-55,-106],[-39,-132],[-12,-136],[-25,-102],[-43,-88]],'#505846','#7d8060',2);
    polygon([[16,-134],[42,-122],[60,-94],[34,-87],[19,-104]],'#424b3c','#777b5e',2);
    // neck and head
    polygon([[-19,-121],[-14,-151],[17,-152],[27,-119]],'#5a5c45','#858060',2);
    ctx.save();ctx.translate(sway,-165);
    polygon([[-42,-2],[-38,-32],[-28,-55],[-10,-67],[17,-65],[35,-50],[41,-20],[32,2],[8,14],[-22,13]],gradient(-68,14,[[0,'#686d4e'],[.36,'#41483a'],[1,'#242a24']]),'#a1936e',2);
    // ears, one torn
    polygon([[-36,-48],[-53,-71],[-48,-31]],'#4b503d','#928668',2);polygon([[30,-48],[46,-69],[43,-24]],'#3f493b','#847c5d',2);
    // broken cap / forehead plating
    polygon([[-34,-49],[-23,-73],[13,-76],[34,-51],[18,-42],[-14,-45]],'#343c34','#828369',2);
    // eyes socket shadows + glowing eye lenses
    ctx.fillStyle='#11140f';ctx.beginPath();ctx.ellipse(-17,-34,11,8,.12,0,Math.PI*2);ctx.ellipse(17,-34,11,8,-.12,0,Math.PI*2);ctx.fill();
    const eyeColor=game.door?'#d9372c':'#ff5949';glow(-17,-34,22,`rgba(242,48,38,${feedMode?.35:.55})`);glow(17,-34,22,`rgba(242,48,38,${feedMode?.35:.55})`);
    ctx.fillStyle=eyeColor;ctx.shadowColor='#ff3b32';ctx.shadowBlur=13;ctx.beginPath();ctx.ellipse(-17,-34,4,3,0,0,Math.PI*2);ctx.ellipse(17,-34,4,3,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    // muzzle, jagged grin
    polygon([[-25,-19],[-13,-11],[13,-11],[26,-20],[19,-1],[-18,1]],'#9b8a69','#c5b495',1);
    polygon([[-20,-12],[-12,-7],[-5,-12],[2,-7],[9,-12],[17,-8],[13,-3],[-15,-3]],'#171614','#d0b998',1);
    for(let i=0;i<5;i++)polygon([[-17+i*7,-11],[-14+i*7,-11],[-15+i*7,-6]],'#d8c8a4');
    line(-25,-22,-9,-18,'#24271f',2);line(10,-21,25,-25,'#23251e',2);
    ctx.restore();
    // arm reach and claw fingers
    polygon([[43,-94],[66,-80],[86,-30],[78,-22],[54,-57],[47,-7],[38,-5],[35,-64]],'#41493c','#71775c',2);
    for(let i=0;i<3;i++)line(78+i*3,-25,88+i*3,-12,'#9b9873',2);
    // torso rib details
    for(let i=0;i<3;i++)line(-23,-82+i*13,18,-79+i*13,'rgba(172,174,132,.35)',2);
    ctx.restore();
  }

  function render(t){
    ctx.save();ctx.setTransform(canvas.width/1000,0,0,canvas.height/600,0,0);
    drawRoom(t,'office',game.flashlight&&!game.powerOut,game.monster);
    if(game.flashlight&&!game.powerOut){
      // Center beam hotspot gives flashlight a tangible cone
      const g=ctx.createRadialGradient(500,335,0,500,335,260);g.addColorStop(0,'rgba(236,238,205,.12)');g.addColorStop(1,'rgba(220,230,200,0)');ctx.fillStyle=g;ctx.fillRect(170,90,660,420);
    }
    if(game.powerOut){rect(0,0,1000,600,`rgba(0,0,0,${.22+Math.sin(t*13)*.04})`);if(Math.sin(t*17)>0.97)rect(0,0,1000,600,'rgba(170,210,177,.1)')}
    // subtle camera grain on game scene
    ctx.globalAlpha=.05;for(let i=0;i<26;i++){let y=(i*41+Math.floor(t*30)%600);line(0,y,1000,y,'#c2d4c7',.5)}ctx.globalAlpha=1;
    ctx.restore();
  }
  function drawFeed(){
    const previous=ctx;ctx=fctx;ctx.setTransform(feed.width/1000,0,0,feed.height/600,0,0);
    const names=['dining','storage','hall','dining','stage'];drawRoom(game.elapsed,names[game.cam],true,game.monster);
    // CCTV static scratches and grain
    ctx.fillStyle='rgba(180,220,195,.045)';for(let i=0;i<95;i++){let x=Math.random()*1000,y=Math.random()*600;ctx.fillRect(x,y,Math.random()*18+.5,1)}
    if(Math.random()<.018){ctx.fillStyle='rgba(210,235,220,.22)';ctx.fillRect(0,rand(0,600),1000,rand(1,4))}
    ctx=previous;
    ui.camName.textContent=CAMS[game.cam][0];ui.camNote.textContent=game.monster>0&&[1,2,4].includes(game.cam)?'Movimiento detectado · revisar':' '+CAMS[game.cam][1];
    const elapsed=Math.floor(game.elapsed);ui.camTime.textContent=`00:${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
  }

  function showWarning(text,seconds=2.2){ui.warning.textContent=text;ui.warning.classList.add('show');game.warningUntil=performance.now()/1000+seconds}
  function updateHUD(){
    const pct=clamp(game.power,0,100);ui.power.textContent=`${Math.ceil(pct)}%`;ui.powerFill.style.width=pct+'%';ui.powerFill.style.background=pct<20?'#ee6459':'var(--mint)';
    const p=clamp(game.elapsed/game.duration,0,1);ui.timeFill.style.width=(p*100)+'%';const hour=Math.floor(p*6);const display=hour===0?12:hour;ui.clock.innerHTML=`${display} <small>AM</small>`;
    const use=(game.flashlight?1:0)+(game.door?1:0)+(game.monitor?1:0)+(game.powerOut?0:0);ui.usage.textContent=['▮ ▯ ▯ ▯','▮ ▮ ▯ ▯','▮ ▮ ▮ ▯','▮ ▮ ▮ ▮'][clamp(use,0,3)];
    ui.status.textContent=game.powerOut?'SIN ENERGÍA':game.monster>=4?'MOVIMIENTO CERCA':game.door?'COMPUERTA CERRADA':game.monitor?'VIGILANCIA ACTIVA':'SISTEMA EN LÍNEA';
    ui.status.style.color=game.monster>=4||game.powerOut?'#ef796b':'';
    ui.flashState.textContent=game.powerOut?'SIN ENERGÍA':game.flashlight?'ENCENDIDA':'APAGADA';$('flashBtn').classList.toggle('active',game.flashlight);
    ui.doorState.textContent=game.door?'CERRADA':'ABIERTA';$('doorBtn').classList.toggle('active',game.door);
    ui.monitorState.textContent=game.monitor?'CERRAR':'ABRIR';$('monitorBtn').classList.toggle('active',game.monitor);
  }
  function playTone(freq=280,dur=.08,type='sine',vol=.08){if(!game.audio)return;try{if(!game.audioCtx)game.audioCtx=new(window.AudioContext||window.webkitAudioContext)();const ac=game.audioCtx;const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+dur)}catch(e){}}
  function startDrone(){if(!game.audio||game.drone)return;try{if(!game.audioCtx)game.audioCtx=new(window.AudioContext||window.webkitAudioContext)();const ac=game.audioCtx;const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=44;g.gain.value=.018;o.connect(g);g.connect(ac.destination);o.start();game.drone=o}catch(e){}}
  function toggleMonitor(force){if(!game.running||game.over)return;game.monitor=force===undefined?!game.monitor:force;if(game.monitor){game.flashlight=false;drawFeed();playTone(540,.11,'square',.045)}else playTone(220,.11,'square',.045);ui.panel.classList.toggle('open',game.monitor);ui.location.style.opacity=game.monitor?'0':'1';updateHUD()}
  function setFlash(on){if(!game.running||game.over)return;game.flashlight=!!on&&game.power>0&&!game.monitor;if(game.flashlight)playTone(450,.035,'sine',.025);updateHUD()}
  function toggleDoor(){if(!game.running||game.over||game.powerOut)return;game.door=!game.door;playTone(game.door?95:145,.17,'sawtooth',.045);if(game.door&&game.monster>=4){game.monster=2;showWarning('GOLPE EN LA COMPUERTA',2.4);game.moveAt=game.elapsed+rand(10,16)}updateHUD()}
  function selectCam(n){game.cam=clamp(n,0,4);document.querySelectorAll('.cam-node').forEach((el,i)=>el.classList.toggle('selected',i===game.cam));drawFeed();playTone(370+game.cam*45,.055,'square',.025)}
  function startGame(){
    Object.assign(game,{running:true,over:false,won:false,elapsed:0,power:100,monster:0,cam:0,monitor:false,flashlight:false,door:false,moveAt:rand(8,12),powerOut:false});
    $('intro').classList.add('hidden');$('endScreen').classList.add('hidden');ui.panel.classList.remove('open');ui.location.style.opacity='1';updateHUD();lastFrame=performance.now()/1000;startDrone();playTone(500,.2,'sine',.04);
  }
  function endGame(won){game.over=true;game.running=false;game.won=won;game.flashlight=false;game.monitor=false;ui.panel.classList.remove('open');ui.location.style.opacity='1';
    const card=$('endScreen').querySelector('.end-card');card.classList.toggle('won',won);card.classList.toggle('dead',!won);$('endIcon').textContent=won?'✳':'◉';$('endEyebrow').textContent=won?'TURNO COMPLETADO':'SEÑAL PERDIDA';$('endTitle').textContent=won?'EL DÍA LLEGÓ':'TE ENCONTRÓ';$('endCopy').textContent=won?'La luz vuelve a entrar por las ventanas. Esta noche, sobreviviste.':'En la oscuridad, algo sonríe. El turno todavía no había terminado.';$('endScreen').classList.remove('hidden');
    if(!won){$('game').classList.add('scare');playTone(48,.75,'sawtooth',.18);setTimeout(()=>$('game').classList.remove('scare'),750)}else playTone(620,.5,'sine',.07);
  }
  function update(dt,now){
    if(!game.running)return;
    game.elapsed+=dt;
    if(game.elapsed>=game.duration){game.elapsed=game.duration;endGame(true);return}
    // Electrical budget: flashlight and shutter are costly. Idle systems draw very little.
    game.power-=dt*(.035+(game.flashlight?1.25:0)+(game.door?.28:0)+(game.monitor?.12:0));
    if(game.power<=0&&!game.powerOut){game.power=0;game.powerOut=true;game.flashlight=false;game.door=false;game.monitor=false;ui.panel.classList.remove('open');showWarning('ENERGÍA AGOTADA',3.3);game.moveAt=game.elapsed+rand(4,7);playTone(70,.5,'triangle',.1)}
    if(game.elapsed>=game.moveAt){
      game.moveAt=game.elapsed+rand(9,15)*(game.powerOut?.65:1)*(game.monitor?.84:1);
      if(game.door&&game.monster>=4){game.monster=2;showWarning('ALGO SE ALEJA…',2.1)}
      else if(game.monster<5){game.monster++;if(game.monster===1)showWarning('RUIDO EN EL ALMACÉN',2);if(game.monster===3)showWarning('MOVIMIENTO EN EL PASILLO',2.2);if(game.monster===4)showWarning('ESTÁ MUY CERCA',2.5);playTone(game.monster>=3?110:190,.2,'triangle',.055)}
    }
    // A held beam forces the creature back if aimed down the hall at the right moment.
    if(game.flashlight&&game.monster>=3&&game.monster<5){game.monster=1;game.moveAt=game.elapsed+rand(12,18);showWarning('LA LUZ LO HACE RETROCEDER',2.1);playTone(720,.12,'sine',.055)}
    if(game.monster>=5&&!game.door){endGame(false);return}
    if(now<game.warningUntil){}else ui.warning.classList.remove('show');
    updateHUD();
  }
  function frame(ts){const now=ts/1000;const dt=Math.min(.07,Math.max(0,now-(lastFrame||now)));lastFrame=now;update(dt,now);render(now);if(game.monitor)drawFeed();requestAnimationFrame(frame)}
  requestAnimationFrame(frame);

  $('startBtn').addEventListener('click',startGame);$('restartBtn').addEventListener('click',startGame);
  $('monitorBtn').addEventListener('click',()=>toggleMonitor());$('closeMonitor').addEventListener('click',()=>toggleMonitor(false));$('doorBtn').addEventListener('click',toggleDoor);
  $('flashBtn').addEventListener('pointerdown',e=>{e.preventDefault();setFlash(true)});['pointerup','pointercancel','pointerleave'].forEach(ev=>$('flashBtn').addEventListener(ev,()=>setFlash(false)));
  document.querySelectorAll('.cam-node').forEach(el=>el.addEventListener('click',()=>selectCam(Number(el.dataset.cam))));
  $('audioBtn').addEventListener('click',()=>{game.audio=!game.audio;$('audioBtn').textContent=game.audio?'◖))':'◖×';if(game.audio){startDrone();playTone(420,.08)}else if(game.drone){try{game.drone.stop()}catch(e){}game.drone=null}});
  window.addEventListener('keydown',e=>{if(e.repeat)return;if(e.code==='KeyC')toggleMonitor();if(e.code==='KeyD')toggleDoor();if(e.code==='Space'){e.preventDefault();setFlash(true)}if(e.code==='Escape'&&game.monitor)toggleMonitor(false);if(e.code.startsWith('Digit')&&Number(e.key)>=1&&Number(e.key)<=5&&game.monitor)selectCam(Number(e.key)-1)});
  window.addEventListener('keyup',e=>{if(e.code==='Space')setFlash(false)});
  window.addEventListener('mousemove',e=>{game.mouseX=clamp((e.clientX/window.innerWidth-.5)*2,-1,1)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&game.flashlight)setFlash(false)});
  updateHUD();
})();
