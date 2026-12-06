import { KeepAwake } from '@capacitor-community/keep-awake';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Media } from '@capacitor-community/media';
import { Share } from '@capacitor/share';
import { COUNTDOWN_DEFAULT, clampCount, countdownGeo, currentIndex, defaultTitle, isRevealed, makeSlots, nextRevealed, resizeSlots } from './countdown.js';

export function mountPrototype(){

var W=720,H=1280;
var cv=document.getElementById('stage'),ctx=cv.getContext('2d');
var video=document.getElementById('cam');
var $=function(id){return document.getElementById(id)};

/* ---------- state ---------- */
var uid=0;
var PRESETS={
  tier:{label:'Tier list',title:'Methods tier list',tiers:[['S: Guaranteed','#ee7f8a'],['A: Elite','#f2b27d'],['B: Effective','#f4de8c'],['C: Hit or miss','#f6f58f'],['D: Weak','#bfef95']]},
  top5:{label:'Top 5',title:'My top 5',tiers:[['1','#ee7f8a'],['2','#f2b27d'],['3','#f4de8c'],['4','#bfef95'],['5','#8fd3f4']]},
  thisthat:{label:'This or that',title:'This or that',tiers:[['THIS','#7fb8ee'],['THAT','#ee7f8a']]},
  rate:{label:'Rate it',title:'Rate it',tiers:[['10/10','#ee7f8a'],['7/10','#f2b27d'],['5/10','#f4de8c'],['2/10','#bfef95']]},
  countdown:{label:'Top N countdown',countdown:COUNTDOWN_DEFAULT}
};
var S={
  title:PRESETS.tier.title,
  tiers:PRESETS.tier.tiers.map(function(t){return{name:t[0],color:t[1]}}),
  items:[],
  template:'tier', slots:makeSlots(COUNTDOWN_DEFAULT), revealed:0,
  cam:'split', key:'ai', mirror:true, facing:'user',
  sens:50, pscale:48, px:50,
  bubble:{x:W-150,y:H-380},
  count:0
};
function addText(t,tier){S.items.push({id:++uid,kind:'text',text:t,tier:tier==null?-1:tier})}
['🍕','🍔','🌮','🍣','🍜','🥗'].forEach(function(e,i){addText(e,i<3?i:-1)});
['🍟','🌭'].forEach(function(e){addText(e,-1)});

/* ---------- geometry ---------- */
function geo(){
  var camH=S.cam==='split'?420:0, headH=76, top=camH+headH, trayH=S.template==='countdown'?0:210, n=Math.max(1,S.tiers.length);
  var area=H-top-trayH;
  return {camH:camH,headH:headH,top:top,trayH:trayH,trayY:H-trayH,rowH:Math.min(120,Math.floor(area/n)),labelW:132};
}
function layoutItems(g){
  var rects=new Map(),availW=W-g.labelW-14;
  if(S.template==='countdown')return rects;
  S.tiers.forEach(function(t,ti){
    var list=S.items.filter(function(i){return i.tier===ti}),n=list.length;
    if(!n)return;
    var s=Math.min(g.rowH-12,88),cap=Math.floor(availW/(s+6));
    if(n>cap)s=Math.max(30,Math.floor(availW/n)-6);
    list.forEach(function(it,k){rects.set(it.id,{x:g.labelW+10+k*(s+6),y:g.top+ti*g.rowH+(g.rowH-s)/2,w:s,h:s})});
  });
  var s2=76,cols=Math.floor((W-24)/(s2+8));
  S.items.filter(function(i){return i.tier===-1}).forEach(function(it,k){
    rects.set(it.id,{x:12+(k%cols)*(s2+8),y:g.trayY+44+Math.floor(k/cols)*(s2+8),w:s2,h:s2});
  });
  return rects;
}

/* ---------- drawing helpers ---------- */
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function drawCover(src,sw,sh,x,y,w,h,mirror){
  var sr=sw/sh,dr=w/h,sx=0,sy=0,sW=sw,sH=sh;
  if(sr>dr){sW=sh*dr;sx=(sw-sW)/2}else{sH=sw/dr;sy=(sh-sH)/2}
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  if(mirror){ctx.translate(x+w,0);ctx.scale(-1,1);ctx.drawImage(src,sx,sy,sW,sH,0,y,w,h)}
  else ctx.drawImage(src,sx,sy,sW,sH,x,y,w,h);
  ctx.restore();
}
function drawItem(it,r,lift){
  ctx.save();
  if(lift){ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=20;ctx.shadowOffsetY=8}
  if(it.kind==='img'&&it.img&&it.img.complete&&it.img.naturalWidth){
    rr(r.x,r.y,r.w,r.h,12);ctx.fillStyle='#000';ctx.fill();ctx.shadowColor='transparent';
    ctx.clip();drawCover(it.img,it.img.naturalWidth,it.img.naturalHeight,r.x,r.y,r.w,r.h,false);
  }else{
    rr(r.x,r.y,r.w,r.h,12);ctx.fillStyle='#2b2f3a';ctx.fill();ctx.shadowColor='transparent';
    var t=it.text||'',isShort=t.length<=3,base=isShort?r.w*0.55:r.w*0.3;
    ctx.font='700 '+base+'px Inter,system-ui,sans-serif';
    var m=ctx.measureText(t).width,sz=m>r.w*0.88?base*r.w*0.88/m:base;
    ctx.font='700 '+sz+'px Inter,system-ui,sans-serif';
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(t,r.x+r.w/2,r.y+r.h/2+1);
  }
  ctx.restore();
}
function fitText(t,maxW,start,weight){
  var sz=start;ctx.font=weight+' '+sz+'px Inter,system-ui,sans-serif';
  var m=ctx.measureText(t).width;
  if(m>maxW){sz=Math.max(14,sz*maxW/m);ctx.font=weight+' '+sz+'px Inter,system-ui,sans-serif'}
}

/* ---------- camera + person cutout ---------- */
var stream=null,camOn=false,seg=null,segBusy=false;
var pc=document.createElement('canvas'),pctx=pc.getContext('2d',{willReadFrequently:true});
var segInput=document.createElement('canvas'),segInputCtx=segInput.getContext('2d');
var personReady=false;
var lastSegSend=0,segMeasureStart=0,segMeasureFrames=0,segFps=0;
var renderMeasureStart=performance.now(),renderMeasureFrames=0,renderFps=0;
function updatePerformance(){
  var now=performance.now();renderMeasureFrames++;
  if(now-renderMeasureStart>=1000){
    renderFps=Math.round(renderMeasureFrames*1000/(now-renderMeasureStart));
    renderMeasureFrames=0;renderMeasureStart=now;
    var status=$('performanceStatus');
    if(status){
      var active=S.cam==='cutout'&&S.key==='ai'&&!!seg;
      status.hidden=!active;
      if(active)status.textContent='Render '+renderFps+' fps · AI cutout '+segFps+' fps · target 24 fps';
    }
  }
}

function setStatus(m){$('camStatus').textContent=m}
async function startCam(){
  stopCam();
  var vc={facingMode:S.facing,width:{ideal:1280},height:{ideal:720}};
  try{stream=await navigator.mediaDevices.getUserMedia({video:vc,audio:{echoCancellation:true,noiseSuppression:true}})}
  catch(e){
    try{stream=await navigator.mediaDevices.getUserMedia({video:vc,audio:true})}
    catch(e1){
      try{stream=await navigator.mediaDevices.getUserMedia({video:vc});setStatus('Camera on. Microphone unavailable, so recordings will be silent.')}
      catch(e2){setStatus('Could not open the camera. Allow camera access, then try again.');return}
    }
  }
  video.srcObject=stream;await video.play();
  camOn=true;$('camBtn').textContent='Stop camera';$('flipBtn').disabled=false;
  if(stream.getAudioTracks().length)setStatus('Camera and mic are on.');
}
function stopCam(){
  if(stream){stream.getTracks().forEach(function(t){t.stop()})}
  stream=null;camOn=false;personReady=false;video.srcObject=null;
  $('camBtn').textContent='Start camera';$('flipBtn').disabled=true;
}
function loadScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
var SEG_BASE=new URL('mediapipe/',window.location.href).href;
async function ensureSeg(){
  if(seg)return true;
  setStatus('Loading AI cutout…');
  try{
    if(!window.SelfieSegmentation)await loadScript(SEG_BASE+'selfie_segmentation.js');
    seg=new window.SelfieSegmentation({locateFile:function(f){return SEG_BASE+f}});
    seg.setOptions({modelSelection:1});
    seg.onResults(function(r){
      var now=performance.now();segMeasureFrames++;
      if(!segMeasureStart)segMeasureStart=now;
      else if(now-segMeasureStart>=1000){
        segFps=Math.round(segMeasureFrames*1000/(now-segMeasureStart));
        segMeasureFrames=0;segMeasureStart=now;
      }
      var w=Math.round(r.image.width/2),h=Math.round(r.image.height/2);
      if(pc.width!==w||pc.height!==h){pc.width=w;pc.height=h}
      pctx.save();pctx.clearRect(0,0,w,h);
      pctx.drawImage(r.segmentationMask,0,0,w,h);
      pctx.globalCompositeOperation='source-in';
      pctx.drawImage(r.image,0,0,w,h);
      pctx.restore();personReady=true;
    });
    setStatus('AI cutout ready.');return true;
  }catch(e){
    seg=null;S.key='chroma';syncUI();
    setStatus('AI cutout assets could not load. Switched to green screen mode.');return false;
  }
}
async function segTick(){
  var now=performance.now();
  if(camOn&&S.cam==='cutout'&&S.key==='ai'&&seg&&video.readyState>=2&&video.videoWidth&&!segBusy&&now-lastSegSend>=1000/30){
    lastSegSend=now;segBusy=true;
    var scale=Math.min(1,640/video.videoWidth),w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale));
    if(segInput.width!==w||segInput.height!==h){segInput.width=w;segInput.height=h}
    segInputCtx.drawImage(video,0,0,w,h);
    try{await seg.send({image:segInput})}catch(e){}
    segBusy=false;
  }
  requestAnimationFrame(segTick);
}
function chromaFrame(){
  if(!camOn||video.readyState<2||!video.videoWidth)return;
  var cw=360,ch=Math.round(cw*video.videoHeight/video.videoWidth);
  if(pc.width!==cw||pc.height!==ch){pc.width=cw;pc.height=ch}
  pctx.drawImage(video,0,0,cw,ch);
  var img=pctx.getImageData(0,0,cw,ch),d=img.data,T=60-S.sens*0.4;
  for(var i=0;i<d.length;i+=4){
    var r=d[i],g=d[i+1],b=d[i+2],m=r>b?r:b,gd=g-m;
    if(gd>T){
      var a=gd>T+30?0:255*(1-(gd-T)/30);
      d[i+3]=a;d[i+1]=m;
    }else if(gd>0){d[i+1]=m+gd*0.5}
  }
  pctx.putImageData(img,0,0);personReady=true;
}
function drawPerson(){
  if(!camOn||!personReady||!pc.width)return;
  var h=H*S.pscale/100,w=pc.width/pc.height*h,x=(W-w)*S.px/100,y=H-h;
  ctx.save();
  if(S.mirror){ctx.translate(x+w/2,0);ctx.scale(-1,1);ctx.translate(-(x+w/2),0)}
  ctx.drawImage(pc,x,y,w,h);ctx.restore();
}

/* ---------- main render ---------- */
var drag=null,rects=new Map(),G=geo();
function render(){
  updatePerformance();
  G=geo();rects=layoutItems(G);
  ctx.fillStyle='#121316';ctx.fillRect(0,0,W,H);

  if(S.cam==='split'){
    if(camOn&&video.videoWidth)drawCover(video,video.videoWidth,video.videoHeight,0,0,W,G.camH,S.mirror);
    else{ctx.fillStyle='#1b1d24';ctx.fillRect(0,0,W,G.camH);ctx.fillStyle='#6b7080';ctx.font='500 26px Inter,system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Camera off',W/2,G.camH/2)}
  }
  /* title band */
  var ty=G.camH;
  ctx.fillStyle='#0b0c0f';ctx.fillRect(0,ty,W,G.headH);
  ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
  fitText(S.title,W-60,40,'800');ctx.fillText(S.title,W/2,ty+G.headH/2+2);

  if(S.template==='countdown')renderCountdown();
  else renderTierList();

  if(S.cam==='cutout'){if(S.key==='chroma')chromaFrame();drawPerson()}
  renderOverlays();
  requestAnimationFrame(render);
}
function renderTierList(){
  /* rows */
  S.tiers.forEach(function(t,i){
    var y=G.top+i*G.rowH;
    ctx.fillStyle=t.color;ctx.fillRect(0,y,G.labelW,G.rowH);
    ctx.fillStyle='#161719';ctx.fillRect(G.labelW,y,W-G.labelW,G.rowH);
    ctx.fillStyle='#000';ctx.fillRect(0,y+G.rowH-2,W,2);
    ctx.fillStyle='#222';ctx.textAlign='center';ctx.textBaseline='middle';
    fitText(t.name,G.labelW-20,30,'600');ctx.fillText(t.name,G.labelW/2,y+G.rowH/2);
  });
  /* tray */
  ctx.fillStyle='#0d0e11';ctx.fillRect(0,G.trayY,W,G.trayH);
  ctx.fillStyle='#6b7080';ctx.font='600 18px Inter,system-ui,sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.fillText('ITEMS · drag into a row',16,G.trayY+22);

  S.items.forEach(function(it){if(drag&&drag.kind==='item'&&drag.it===it)return;var r=rects.get(it.id);if(r)drawItem(it,r,false)});
}
function renderOverlays(){
  if(S.cam==='bubble'&&camOn&&video.videoWidth){
    var b=S.bubble,R=120;
    ctx.save();ctx.beginPath();ctx.arc(b.x,b.y,R,0,Math.PI*2);ctx.clip();
    drawCover(video,video.videoWidth,video.videoHeight,b.x-R,b.y-R,R*2,R*2,S.mirror);ctx.restore();
    ctx.lineWidth=6;ctx.strokeStyle='#ff6a3d';ctx.beginPath();ctx.arc(b.x,b.y,R,0,Math.PI*2);ctx.stroke();
  }
  if(drag&&drag.kind==='item'){
    var s=84;drawItem(drag.it,{x:drag.x-s/2,y:drag.y-s/2,w:s,h:s},true);
  }
  if(S.count>0){
    ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#fff';ctx.font='800 260px Space Grotesk,Inter,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(String(S.count),W/2,H/2);
  }
}

/* ---------- Top N countdown ---------- */
function drawMedia(m,x,y,w,h){
  if(!m)return false;
  if(m.kind==='img'&&m.el.complete&&m.el.naturalWidth){drawCover(m.el,m.el.naturalWidth,m.el.naturalHeight,x,y,w,h,false);return true}
  if(m.kind==='video'&&m.el.readyState>=2&&m.el.videoWidth){drawCover(m.el,m.el.videoWidth,m.el.videoHeight,x,y,w,h,false);return true}
  return false;
}
function renderCountdown(){
  var n=S.slots.length,cg=countdownGeo(G.top,H,n,W),cur=currentIndex(n,S.revealed),hr=cg.hero;
  /* hero card: the slot revealed last */
  ctx.save();rr(hr.x,hr.y,hr.w,hr.h,18);ctx.fillStyle='#0b0c0f';ctx.fill();ctx.clip();
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(cur<0){
    ctx.fillStyle='#ff6a3d';ctx.font='800 '+Math.min(220,hr.h*0.5)+'px Space Grotesk,Inter,sans-serif';
    ctx.fillText('#'+n,W/2,hr.y+hr.h*0.45);
    ctx.fillStyle='#9096a5';fitText('Tap to start the countdown',hr.w-40,30,'600');
    ctx.fillText('Tap to start the countdown',W/2,hr.y+hr.h*0.82);
  }else{
    var slot=S.slots[cur];
    if(!drawMedia(slot.media,hr.x,hr.y,hr.w,hr.h)){
      ctx.fillStyle='#1b1d24';ctx.fillRect(hr.x,hr.y,hr.w,hr.h);
      ctx.fillStyle='#3a3e4b';ctx.font='800 '+Math.min(200,hr.h*0.45)+'px Space Grotesk,Inter,sans-serif';
      ctx.fillText('#'+(cur+1),W/2,hr.y+hr.h*0.45);
    }
    /* title overlay on a bottom fade */
    var fade=Math.min(150,hr.h*0.45),grad=ctx.createLinearGradient(0,hr.y+hr.h-fade,0,hr.y+hr.h);
    grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(0,0,0,.85)');
    ctx.fillStyle=grad;ctx.fillRect(hr.x,hr.y+hr.h-fade,hr.w,fade);
    if(slot.title){
      ctx.fillStyle='#fff';fitText(slot.title,hr.w-48,48,'800');
      ctx.fillText(slot.title,W/2,hr.y+hr.h-Math.min(48,fade/3));
    }
    /* rank badge */
    var bs=Math.min(110,hr.h*0.3);
    rr(hr.x+14,hr.y+14,bs,bs,16);ctx.fillStyle='#ff6a3d';ctx.fill();
    ctx.fillStyle='#1a0903';ctx.font='800 '+bs*0.55+'px Space Grotesk,Inter,sans-serif';
    ctx.fillText('#'+(cur+1),hr.x+14+bs/2,hr.y+14+bs/2+2);
  }
  ctx.restore();
  /* list of all ranks, #1 at the top; unrevealed ones stay hidden */
  var L=cg.list;
  S.slots.forEach(function(slot,i){
    var y=L.y+i*L.rowH,shown=isRevealed(i,n,S.revealed),h=L.rowH-6;
    rr(L.x,y,L.w,h,10);ctx.fillStyle=i===cur?'#2a2d3a':'#181a20';ctx.fill();
    if(i===cur){ctx.lineWidth=3;ctx.strokeStyle='#ff6a3d';ctx.stroke()}
    ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.fillStyle=shown?'#ff6a3d':'#6b7080';ctx.font='800 '+h*0.55+'px Space Grotesk,Inter,sans-serif';
    ctx.fillText('#'+(i+1),L.x+36,y+h/2+1);
    var tx=L.x+72;
    if(shown&&slot.media){
      ctx.save();rr(tx,y+4,h-8,h-8,6);ctx.clip();drawMedia(slot.media,tx,y+4,h-8,h-8);ctx.restore();tx+=h;
    }
    var label=shown?(slot.title||'Rank '+(i+1)):'???';
    ctx.textAlign='left';ctx.fillStyle=shown?'#eceef3':'#4a4f5e';
    fitText(label,L.x+L.w-tx-14,h*0.45,'700');ctx.fillText(label,tx,y+h/2+1);
  });
}
function syncSlotPlayback(){
  var cur=currentIndex(S.slots.length,S.revealed);
  S.slots.forEach(function(slot,i){
    var m=slot.media;if(!m||m.kind!=='video')return;
    if(i===cur){m.el.currentTime=0;m.el.play().catch(function(){})}else m.el.pause();
  });
}
function revealNext(){
  if(S.template!=='countdown')return;
  S.revealed=nextRevealed(S.slots.length,S.revealed);syncSlotPlayback();
}
function resetReveal(){S.revealed=0;syncSlotPlayback()}
function releaseMedia(m){if(m&&m.url)URL.revokeObjectURL(m.url)}

/* ---------- pointer interaction ---------- */
function pt(e){var r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
cv.addEventListener('pointerdown',function(e){
  var p=pt(e);
  for(var i=S.items.length-1;i>=0;i--){
    var it=S.items[i],r=rects.get(it.id);
    if(r&&p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h){
      drag={kind:'item',it:it,x:p.x,y:p.y};cv.setPointerCapture(e.pointerId);return;
    }
  }
  if(S.cam==='bubble'&&camOn){
    var dx=p.x-S.bubble.x,dy=p.y-S.bubble.y;
    if(dx*dx+dy*dy<120*120){drag={kind:'bubble',ox:dx,oy:dy};cv.setPointerCapture(e.pointerId);return}
  }
  /* countdown: a tap anywhere below the title reveals the next rank */
  if(S.template==='countdown'&&p.y>=G.top)revealNext();
});
cv.addEventListener('pointermove',function(e){
  if(!drag)return;var p=pt(e);
  if(drag.kind==='item'){drag.x=p.x;drag.y=p.y}
  else{S.bubble.x=Math.max(120,Math.min(W-120,p.x-drag.ox));S.bubble.y=Math.max(120,Math.min(H-120,p.y-drag.oy))}
});
function endDrag(e){
  if(!drag)return;
  if(drag.kind==='item')dropItem(drag.it,drag.x,drag.y);
  drag=null;renderChips();
}
cv.addEventListener('pointerup',endDrag);
cv.addEventListener('pointercancel',function(){drag=null});
function dropItem(it,x,y){
  var target=null;
  if(y>=G.trayY)target=-1;
  else if(y>=G.top&&y<G.top+G.rowH*S.tiers.length)target=Math.floor((y-G.top)/G.rowH);
  if(target===null)return;
  var before=null,group=S.items.filter(function(i){return i!==it&&i.tier===target});
  for(var k=0;k<group.length;k++){
    var r=rects.get(group[k].id);
    if(r&&y<r.y+r.h&&x<r.x+r.w/2){before=group[k];break}
  }
  S.items=S.items.filter(function(i){return i!==it});it.tier=target;
  if(before)S.items.splice(S.items.indexOf(before),0,it);else S.items.push(it);
}

/* ---------- controls ---------- */
function syncUI(){
  [].forEach.call($('layoutSeg').children,function(b){b.setAttribute('aria-pressed',b.dataset.v===S.cam)});
  [].forEach.call($('keySeg').children,function(b){b.setAttribute('aria-pressed',b.dataset.v===S.key)});
  $('cutoutOpts').hidden=S.cam!=='cutout';
  $('sensField').hidden=S.key!=='chroma';
}
$('layoutSeg').addEventListener('click',async function(e){
  var b=e.target.closest('button');if(!b)return;
  S.cam=b.dataset.v;personReady=false;syncUI();
  if(S.cam==='cutout'&&S.key==='ai')await ensureSeg();
});
$('keySeg').addEventListener('click',async function(e){
  var b=e.target.closest('button');if(!b)return;
  S.key=b.dataset.v;personReady=false;syncUI();
  if(S.key==='ai')await ensureSeg();
});
$('camBtn').addEventListener('click',async function(){
  if(camOn){stopCam();setStatus('Camera is off.');return}
  await startCam();
  if(camOn&&S.cam==='cutout'&&S.key==='ai')ensureSeg();
});
$('flipBtn').addEventListener('click',async function(){
  S.facing=S.facing==='user'?'environment':'user';
  S.mirror=S.facing==='user';$('mirror').checked=S.mirror;await startCam();
});
$('mirror').addEventListener('change',function(e){S.mirror=e.target.checked});
$('sens').addEventListener('input',function(e){S.sens=+e.target.value});
$('pscale').addEventListener('input',function(e){S.pscale=+e.target.value});
$('px').addEventListener('input',function(e){S.px=+e.target.value});

document.querySelector('.tabs').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  [].forEach.call(document.querySelectorAll('.tabs button'),function(x){x.setAttribute('aria-selected',x===b)});
  ['camera','template','items'].forEach(function(n){$('pane-'+n).hidden=n!==b.dataset.tab});
});

/* template tab */
function renderPresets(){
  var box=$('presets');box.textContent='';
  Object.keys(PRESETS).forEach(function(k){
    var b=document.createElement('button');b.textContent=PRESETS[k].label;
    b.addEventListener('click',function(){
      var p=PRESETS[k];
      if(p.countdown){
        S.template='countdown';
        if(!S.slots.length)S.slots=makeSlots(p.countdown);
        S.title=p.title||defaultTitle(S.slots.length);resetReveal();
      }else{
        S.template='tier';S.title=p.title;
        S.tiers=p.tiers.map(function(t){return{name:t[0],color:t[1]}});
        S.items.forEach(function(i){if(i.tier>=S.tiers.length)i.tier=-1});
      }
      $('title').value=S.title;syncTemplateUI();renderTierRows();renderSlotRows();renderChips();
    });
    box.appendChild(b);
  });
}
function renderTierRows(){
  var box=$('tierRows');box.textContent='';
  S.tiers.forEach(function(t,i){
    var row=document.createElement('div');row.className='row';
    var c=document.createElement('input');c.type='color';c.value=t.color;c.setAttribute('aria-label','Row color');
    c.addEventListener('input',function(){t.color=c.value});
    var n=document.createElement('input');n.type='text';n.value=t.name;n.maxLength=24;n.setAttribute('aria-label','Row name');
    n.addEventListener('input',function(){t.name=n.value});
    var x=document.createElement('button');x.textContent='✕';x.setAttribute('aria-label','Remove row');
    x.addEventListener('click',function(){
      if(S.tiers.length<=1)return;
      S.items.forEach(function(it){if(it.tier===i)it.tier=-1;else if(it.tier>i)it.tier--});
      S.tiers.splice(i,1);renderTierRows();renderChips();
    });
    row.appendChild(c);row.appendChild(n);row.appendChild(x);box.appendChild(row);
  });
}
$('addTier').addEventListener('click',function(){
  if(S.tiers.length>=8)return;
  S.tiers.push({name:'New row',color:'#8fd3f4'});renderTierRows();
});
$('title').addEventListener('input',function(e){S.title=e.target.value});

/* countdown slots: each rank owns a title and one clip or image */
function syncTemplateUI(){
  var cd=S.template==='countdown';
  $('tierSection').hidden=cd;$('slotSection').hidden=!cd;
  $('slotCount').value=S.slots.length;
}
function renderSlotRows(){
  var box=$('slotRows');box.textContent='';
  S.slots.forEach(function(slot,i){
    var row=document.createElement('div');row.className='row slot';
    var num=document.createElement('span');num.className='rank';num.textContent='#'+(i+1);
    var n=document.createElement('input');n.type='text';n.value=slot.title;n.maxLength=32;
    n.placeholder='Title for #'+(i+1);n.setAttribute('aria-label','Title for rank '+(i+1));
    n.addEventListener('input',function(){slot.title=n.value});
    var up=document.createElement('label');up.className='btn';
    var f=document.createElement('input');f.type='file';f.accept='image/*,video/*';f.hidden=true;
    if(slot.media){
      var th=document.createElement(slot.media.kind==='video'?'video':'img');th.className='thumb';
      th.src=slot.media.url;th.muted=true;th.setAttribute('aria-hidden','true');up.appendChild(th);
    }else up.appendChild(document.createTextNode('Clip or image'));
    up.setAttribute('aria-label',(slot.media?'Replace':'Add')+' clip or image for rank '+(i+1));
    f.addEventListener('change',function(){
      var file=f.files&&f.files[0];if(!file)return;
      releaseMedia(slot.media);slot.media=loadSlotMedia(file);renderSlotRows();
    });
    up.appendChild(f);
    row.appendChild(num);row.appendChild(n);row.appendChild(up);
    if(slot.media){
      var x=document.createElement('button');x.textContent='✕';x.setAttribute('aria-label','Remove media for rank '+(i+1));
      x.addEventListener('click',function(){releaseMedia(slot.media);slot.media=null;renderSlotRows()});
      row.appendChild(x);
    }
    box.appendChild(row);
  });
}
function loadSlotMedia(file){
  var url=URL.createObjectURL(file),isVideo=file.type.indexOf('video/')===0,el;
  if(isVideo){
    el=document.createElement('video');el.muted=true;el.loop=true;el.playsInline=true;el.preload='auto';
    el.setAttribute('playsinline','');el.src=url;
    el.addEventListener('loadeddata',syncSlotPlayback,{once:true});
  }else{el=new Image();el.src=url}
  return {kind:isVideo?'video':'img',el:el,url:url};
}
$('slotCount').addEventListener('change',function(e){
  var n=clampCount(e.target.value);e.target.value=n;
  if(n===S.slots.length)return; /* change also fires on blur: don't rebuild rows the user just tapped */
  var oldDefault=S.title===defaultTitle(S.slots.length);
  var r=resizeSlots(S.slots,n);
  r.dropped.forEach(function(sl){releaseMedia(sl.media)});
  S.slots=r.slots;e.target.value=S.slots.length;
  if(oldDefault){S.title=defaultTitle(S.slots.length);$('title').value=S.title}
  resetReveal();renderSlotRows();
});
$('revealBtn').addEventListener('click',revealNext);
$('resetRevealBtn').addEventListener('click',resetReveal);

/* items tab */
function renderChips(){
  var box=$('chips');box.textContent='';
  S.items.forEach(function(it){
    var c=document.createElement('span');c.className='chip';
    if(it.kind==='img'&&it.img){var im=document.createElement('img');im.src=it.img.src;im.alt='';c.appendChild(im)}
    else{var s=document.createElement('span');s.textContent=it.text;c.appendChild(s)}
    var x=document.createElement('button');x.textContent='✕';x.setAttribute('aria-label','Remove item');
    x.addEventListener('click',function(){S.items=S.items.filter(function(i){return i!==it});renderChips()});
    c.appendChild(x);box.appendChild(c);
  });
}
function addFromInput(){
  var v=$('itemText').value;
  v.split(',').map(function(s){return s.trim()}).filter(Boolean).forEach(function(t){addText(t,-1)});
  $('itemText').value='';renderChips();
}
$('addItem').addEventListener('click',addFromInput);
$('itemText').addEventListener('keydown',function(e){if(e.key==='Enter')addFromInput()});
$('imgs').addEventListener('change',function(e){
  [].forEach.call(e.target.files,function(f){
    var img=new Image();img.onload=function(){renderChips()};
    img.src=URL.createObjectURL(f);
    S.items.push({id:++uid,kind:'img',img:img,tier:-1});
  });
  e.target.value='';renderChips();
});

/* ---------- recording ---------- */
var rec=null,chunks=[],recStart=0,tick=null,lastUrl=null,lastFile=null;
var nativeOutput=false,lastNativeFilePath=null,lastNativeFileUri=null,appendQueue=Promise.resolve(),nativeAppendError=null;
function pickMime(){
  var c=['video/mp4;codecs="avc1.42E01E,mp4a.40.2"','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
  for(var i=0;i<c.length;i++){if(window.MediaRecorder&&MediaRecorder.isTypeSupported(c[i]))return c[i]}
  return '';
}
function blobToBase64(blob){
  return new Promise(function(resolve,reject){
    var reader=new FileReader();
    reader.onload=function(){resolve(String(reader.result).split(',')[1]||'')};
    reader.onerror=function(){reject(reader.error||new Error('Could not read recording chunk'))};
    reader.readAsDataURL(blob);
  });
}
function fmt(ms){var s=Math.floor(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function setRecUI(on){
  $('recBtn').classList.toggle('live',on);
  $('recLabel').textContent=on?'Stop':'Record';
  (on?KeepAwake.keepAwake():KeepAwake.allowSleep()).catch(function(){});
}
async function startRecording(){
  if(!window.MediaRecorder){setStatus('This browser cannot record video. Try Chrome, Edge or Safari 14.1+.');return}
  $('result').hidden=true;
  if(S.template==='countdown')resetReveal();
  for(var n=3;n>0;n--){S.count=n;await new Promise(function(r){setTimeout(r,800)})}
  S.count=0;
  nativeOutput=Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='ios';
  var mime=pickMime(),ext=mime&&mime.indexOf('mp4')>-1?'mp4':(nativeOutput?'mp4':'webm');
  if(lastNativeFilePath)await Filesystem.deleteFile({path:lastNativeFilePath,directory:Directory.Cache}).catch(function(){});
  lastNativeFileUri=null;
  lastNativeFilePath=nativeOutput?'afterframe-'+Date.now()+'.'+ext:null;
  appendQueue=Promise.resolve();nativeAppendError=null;
  if(nativeOutput)await Filesystem.writeFile({path:lastNativeFilePath,data:'',directory:Directory.Cache,recursive:true});
  var out=cv.captureStream(30);
  if(stream)stream.getAudioTracks().forEach(function(t){out.addTrack(t)});
  var opts={videoBitsPerSecond:6000000};if(mime)opts.mimeType=mime;
  rec=new MediaRecorder(out,opts);chunks=[];
  rec.ondataavailable=function(e){
    if(!e.data||!e.data.size)return;
    if(nativeOutput){
      appendQueue=appendQueue.then(async function(){
        if(nativeAppendError)return;
        try{await Filesystem.appendFile({path:lastNativeFilePath,data:await blobToBase64(e.data),directory:Directory.Cache})}
        catch(error){nativeAppendError=error}
      });
    }else chunks.push(e.data);
  };
  rec.onstop=function(){finishRecording().catch(function(error){setStatus('Could not prepare the recording: '+error.message)})};
  rec.start(500);recStart=Date.now();setRecUI(true);
  tick=setInterval(function(){$('timer').textContent=fmt(Date.now()-recStart)},250);
}
function stopRecording(){if(rec&&rec.state!=='inactive')rec.stop();clearInterval(tick);setRecUI(false)}
async function finishRecording(){
  var type=(rec&&rec.mimeType)||pickMime()||'video/mp4',ext=type.indexOf('mp4')>-1?'mp4':'webm';
  if(lastUrl&&!nativeOutput)URL.revokeObjectURL(lastUrl);
  if(nativeOutput){
    await appendQueue;
    if(nativeAppendError)throw nativeAppendError;
    var saved=await Filesystem.getUri({path:lastNativeFilePath,directory:Directory.Cache});
    lastNativeFileUri=saved.uri;
    lastUrl=Capacitor.convertFileSrc(saved.uri);
    lastFile=null;
    $('dl').hidden=true;
    $('savePhotoBtn').hidden=false;
    $('shareBtn').hidden=false;
  }else{
    var blob=new Blob(chunks,{type:type.split(';')[0]});
    lastUrl=URL.createObjectURL(blob);
    lastFile=new File([blob],'afterframe-'+Date.now()+'.'+ext,{type:blob.type});
    $('dl').hidden=false;$('dl').href=lastUrl;$('dl').download=lastFile.name;
    $('savePhotoBtn').hidden=true;
    $('shareBtn').hidden=!(navigator.canShare&&navigator.canShare({files:[lastFile]}));
  }
  $('preview').src=lastUrl;
  $('result').hidden=false;$('result').scrollIntoView({behavior:'smooth',block:'nearest'});
}
$('recBtn').addEventListener('click',function(){
  if(S.count>0)return;
  if(rec&&rec.state==='recording')stopRecording();else startRecording();
});
$('savePhotoBtn').addEventListener('click',async function(){
  if(!lastNativeFileUri)return;
  $('savePhotoBtn').disabled=true;
  try{await Media.saveVideo({path:lastNativeFileUri});setStatus('Saved to Photos.')}
  catch(error){setStatus('Could not save to Photos: '+error.message)}
  finally{$('savePhotoBtn').disabled=false}
});
$('shareBtn').addEventListener('click',function(){
  if(lastNativeFileUri)Share.share({files:[lastNativeFileUri],title:'Afterframe'}).catch(function(error){setStatus('Could not share the recording: '+error.message)});
  else if(lastFile&&navigator.share)navigator.share({files:[lastFile],title:'Afterframe'}).catch(function(){});
});

/* ---------- boot ---------- */
$('title').value=S.title;
renderPresets();renderTierRows();renderSlotRows();syncTemplateUI();renderChips();syncUI();
requestAnimationFrame(render);requestAnimationFrame(segTick);

}
