// BOMBER ARENA - 20-level top-down arcade game
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height, TILE = 60, COLS = 13, ROWS = 9;
const $ = id => document.getElementById(id);
const menuScreen = $('menuScreen'), levelScreen = $('levelScreen'), skinScreen = $('skinScreen'), gameScreen = $('gameScreen');
const pauseOverlay = $('pauseOverlay'), endOverlay = $('endOverlay');
const MAX_LEVEL = 20;
const settingsScreen = $('settingsScreen');
const worldMapScreen = $('worldMapScreen'), achievementsScreen = $('achievementsScreen'), missionsScreen = $('missionsScreen');

const skins = [
  {name:'Shadow Ninja',color:'#202b42',hair:'#11151e',accent:'#a8ff60'},
  {name:'Blaze Hero',color:'#e45a30',hair:'#ffbd45',accent:'#ffe36a'},
  {name:'Storm Warrior',color:'#405a9b',hair:'#171c35',accent:'#78d9ff'},
  {name:'Crimson Rogue',color:'#9d293b',hair:'#25202a',accent:'#ff758c'},
  {name:'Frost Knight',color:'#d8e9f2',hair:'#a8dfff',accent:'#54caff'},
  {name:'Night Raven',color:'#30243f',hair:'#10101c',accent:'#c68aff'},
  {name:'Golden Monk',color:'#d99c35',hair:'#633d21',accent:'#fff09a'},
  {name:'Emerald Ninja',color:'#287c55',hair:'#182c23',accent:'#8dffb1'},
  {name:'Cyber Fighter',color:'#566273',hair:'#c6d5e2',accent:'#58f4ff'},
  {name:'Red Phantom',color:'#742d30',hair:'#25131b',accent:'#ff5d5d'}
];
const BOT_TYPES = [
  {type:'hunter',name:'HUNTER',skin:3},
  {type:'trapper',name:'TRAPPER',skin:4},
  {type:'survivor',name:'SURVIVOR',skin:5}
];
let selectedSkin = 0, currentLevel = 1, unlockedLevel = 1;
let coins=0, xp=0, ownedSkins=[0], soundOn=true, musicOn=false, shakeOn=true, themeMode='light', audioCtx=null, musicTimer=null, arenaTheme=0, shakeTimer=0;
let stats={wins:0,bombsPlaced:0,powerups:0,completedLevels:0};
let achievements={firstVictory:false,bombMaster:false,worldConqueror:false};
let dailyMissions=null;
let map = [], player = null, bots = [], bombs = [], flames = [], powerups = [];
let gameRunning = false, paused = false, gameEnded = false, lastTime = 0, animationId = null;
let tauntCooldown = 0, activeTaunt = null, bombKeyDown = false;
const keys = {up:false,down:false,left:false,right:false};
const tauntMessages = ['COME ON!','TOO SLOW!','CATCH ME!','NICE TRY!','IS THAT ALL?','HAHA!','GOOD LUCK!'];

try { const saved=JSON.parse(localStorage.getItem('bomberArenaSave')||'{}'); stats={...stats,...(saved.stats||{})}; achievements={...achievements,...(saved.achievements||{})}; dailyMissions=saved.dailyMissions||null; unlockedLevel=Math.max(1,Math.min(MAX_LEVEL,Number(saved.unlockedLevel)||Number(localStorage.getItem('bomberArenaUnlocked'))||1)); coins=Math.max(0,Number(saved.coins)||0); xp=Math.max(0,Number(saved.xp)||0); ownedSkins=Array.isArray(saved.ownedSkins)?saved.ownedSkins:[0]; if(!ownedSkins.includes(0))ownedSkins.unshift(0); selectedSkin=Math.max(0,Math.min(skins.length-1,Number(saved.selectedSkin)||0)); soundOn=saved.soundOn!==false; musicOn=!!saved.musicOn; shakeOn=saved.shakeOn!==false; themeMode=saved.themeMode==='dark'?'dark':'light'; } catch (_) { unlockedLevel=1; themeMode='light'; }

function showScreen(name){
  [menuScreen,levelScreen,skinScreen,gameScreen,settingsScreen,worldMapScreen,achievementsScreen,missionsScreen].forEach(s=>s.classList.add('hidden'));
  if(name==='menu') menuScreen.classList.remove('hidden');
  if(name==='levels') levelScreen.classList.remove('hidden');
  if(name==='skins') skinScreen.classList.remove('hidden');
  if(name==='game') gameScreen.classList.remove('hidden');
  if(name==='settings') settingsScreen.classList.remove('hidden');
  if(name==='worldmap'){worldMapScreen.classList.remove('hidden');renderWorldMap();}
  if(name==='achievements'){achievementsScreen.classList.remove('hidden');renderAchievements();}
  if(name==='missions'){missionsScreen.classList.remove('hidden');renderDailyMissions();}
  updateMenuProgress(); updateWallet();
}
function updateMenuProgress(){
  $('menuProgress').textContent = `LEVEL ${String(unlockedLevel).padStart(2,'0')} / ${MAX_LEVEL}`;
  const bar=$('menuXpBar'); if(bar)bar.style.width=`${xp%100}%`;
  const world=Math.min(3,Math.floor((unlockedLevel-1)/5));
  const names=['MEADOW','DESERT','FROSTLAND','LAVA CAVERN'],emojis=['🌿','🏜️','❄️','🌋'];
  const ranges=['LEVELS 01 — 05','LEVELS 06 — 10','LEVELS 11 — 15','LEVELS 16 — 20'];
  if($('menuWorldName'))$('menuWorldName').textContent=names[world];
  if($('menuWorldEmoji'))$('menuWorldEmoji').textContent=emojis[world];
  if($('menuWorldLevels'))$('menuWorldLevels').textContent=ranges[world];
  if($('menuSkinName'))$('menuSkinName').textContent=skins[selectedSkin].name.toUpperCase();
  const preview=$('menuCharacterPreview');
  if(preview){const pctx=preview.getContext('2d');pctx.clearRect(0,0,preview.width,preview.height);drawCharacter(pctx,110,132,142,skins[selectedSkin],'down');}
}
function applyTheme(){document.documentElement.dataset.theme=themeMode;const toggle=$('themeToggle');if(toggle){toggle.textContent=themeMode==='dark'?'🌙 DARK MODE':'☀️ LIGHT MODE';toggle.setAttribute('aria-pressed',String(themeMode==='dark'));}const meta=document.querySelector('meta[name=theme-color]');if(meta)meta.content=themeMode==='dark'?'#101b2c':'#69c9ed';}
function persistSave(){try{localStorage.setItem('bomberArenaSave',JSON.stringify({unlockedLevel,coins,xp,ownedSkins,selectedSkin,soundOn,musicOn,shakeOn,themeMode,stats,achievements,dailyMissions}));}catch(_){}updateWallet();}
function updateWallet(){if($('coinReadout'))$('coinReadout').textContent=coins;if($('xpReadout'))$('xpReadout').textContent=xp;if($('xpLevel'))$('xpLevel').textContent=Math.floor(xp/100)+1;}
function saveProgress(){unlockedLevel=Math.max(unlockedLevel,Math.min(MAX_LEVEL,currentLevel+1));persistSave();updateLevelCards();updateMenuProgress();}
function awardProgress(){coins+=35+currentLevel*5;xp+=50+currentLevel*10;stats.wins++;stats.completedLevels=Math.max(stats.completedLevels,currentLevel);recordMissionProgress('wins',1);unlockAchievement('firstVictory');if(stats.bombsPlaced>=50)unlockAchievement('bombMaster');if(currentLevel===MAX_LEVEL)unlockAchievement('worldConqueror');persistSave();}
const achievementDefs=[
  {id:'firstVictory',icon:'🥇',name:'FIRST VICTORY',desc:'Win your first battle',reward:50},
  {id:'bombMaster',icon:'💣',name:'BOMB MASTER',desc:'Place 50 bombs',reward:100},
  {id:'worldConqueror',icon:'👑',name:'WORLD CONQUEROR',desc:'Complete all 20 levels',reward:250}
];
const worldDefs=[
  {name:'MEADOW',emoji:'🌿',desc:'A bright green beginning',levels:'01 — 05',className:'meadow'},
  {name:'DESERT',emoji:'🏜️',desc:'Hot sands and tougher rivals',levels:'06 — 10',className:'desert'},
  {name:'FROSTLAND',emoji:'❄️',desc:'Frozen paths. Faster enemies.',levels:'11 — 15',className:'frost'},
  {name:'LAVA CAVERN',emoji:'🌋',desc:'The final, fiery challenge',levels:'16 — 20',className:'lava'}
];
function todayKey(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function ensureDailyMissions(){
  if(!dailyMissions||dailyMissions.date!==todayKey())dailyMissions={date:todayKey(),items:[
    {id:'wins',title:'ARENA CHAMPION',desc:'Win 1 battle',target:1,progress:0,reward:60,claimed:false,icon:'🏆'},
    {id:'bombs',title:'BOMB DROPPER',desc:'Place 5 bombs',target:5,progress:0,reward:35,claimed:false,icon:'💣'},
    {id:'powerups',title:'POWER HUNTER',desc:'Collect 2 power-ups',target:2,progress:0,reward:45,claimed:false,icon:'⚡'}
  ]};
}
function recordMissionProgress(id,amount=1){ensureDailyMissions();const m=dailyMissions.items.find(x=>x.id===id);if(m&&!m.claimed)m.progress=Math.min(m.target,m.progress+amount);persistSave();if(missionsScreen&&!missionsScreen.classList.contains('hidden'))renderDailyMissions();}
function unlockAchievement(id){const def=achievementDefs.find(a=>a.id===id);if(!def||achievements[id])return;achievements[id]=true;coins+=def.reward;playSfx('unlock');persistSave();if(!achievementsScreen.classList.contains('hidden'))renderAchievements();}
function renderAchievements(){const grid=$('achievementGrid');if(!grid)return;grid.innerHTML='';achievementDefs.forEach(a=>{const done=!!achievements[a.id];const card=document.createElement('article');card.className='achievement-card'+(done?' earned':'');card.innerHTML=`<div class="achievement-icon">${a.icon}</div><div class="achievement-copy"><strong>${a.name}</strong><p>${a.desc}</p><small>${done?'✓ UNLOCKED':`REWARD: ${a.reward} COINS`}</small></div><span class="achievement-status">${done?'★':'🔒'}</span>`;grid.appendChild(card);});}
function renderDailyMissions(){ensureDailyMissions();const grid=$('dailyMissionGrid');if(!grid)return;grid.innerHTML='';dailyMissions.items.forEach(m=>{const done=m.progress>=m.target;const card=document.createElement('article');card.className='daily-card'+(m.claimed?' claimed':'');const pct=Math.min(100,m.progress/m.target*100);card.innerHTML=`<div class="daily-icon">${m.icon}</div><div class="daily-info"><strong>${m.title}</strong><p>${m.desc}</p><div class="daily-progress"><i style="width:${pct}%"></i></div><small>${m.progress} / ${m.target} COMPLETE</small></div><button class="claim-button" ${(!done||m.claimed)?'disabled':''}>${m.claimed?'CLAIMED':done?`CLAIM +${m.reward}`:`🪙 ${m.reward}`}</button>`;const btn=card.querySelector('button');btn.addEventListener('click',()=>{if(!done||m.claimed)return;m.claimed=true;coins+=m.reward;playSfx('unlock');persistSave();renderDailyMissions();});grid.appendChild(card);});}
function renderWorldMap(){const grid=$('worldMapGrid');if(!grid)return;grid.innerHTML='';worldDefs.forEach((w,i)=>{const start=i*5+1,end=start+4,unlocked=unlockedLevel>=start,completed=stats.completedLevels>=end;const card=document.createElement('article');card.className=`world-node ${w.className} ${unlocked?'available':'locked'}`;card.innerHTML=`<div class="world-node-art">${w.emoji}</div><div class="world-node-copy"><small>WORLD ${i+1}</small><strong>${w.name}</strong><p>${w.desc}</p><span>LEVELS ${w.levels}</span></div><div class="world-node-state">${completed?'⭐':unlocked?'●':'🔒'}</div><div class="world-stage-list"></div>`;const stages=card.querySelector('.world-stage-list');for(let n=start;n<=end;n++){const b=document.createElement('button');b.className='world-stage'+(n<=unlockedLevel?' open':'');b.textContent=n<=unlockedLevel?(n<unlockedLevel?'★':String(n).padStart(2,'0')):'🔒';b.disabled=n>unlockedLevel;b.title=`Level ${n}`;b.addEventListener('click',()=>{currentLevel=n;startGame();});stages.appendChild(b);}grid.appendChild(card);});}
function playSfx(kind){if(!soundOn)return;const patterns={bomb:[[180,.08,'square',.022],[125,.07,'sawtooth',.018]],explosion:[[95,.16,'sawtooth',.05],[65,.20,'triangle',.035]],collect:[[620,.07,'sine',.025],[820,.10,'sine',.025],[1040,.12,'triangle',.02]],victory:[[523,.12,'triangle',.04],[659,.12,'triangle',.04],[784,.18,'triangle',.04],[1046,.25,'triangle',.035]],unlock:[[660,.08,'sine',.03],[880,.10,'sine',.03],[1175,.16,'triangle',.025]]};(patterns[kind]||[]).forEach((a,i)=>setTimeout(()=>playTone(...a),i*75));}
function playTone(freq=440,duration=.09,type='sine',volume=.035){if(!soundOn)return;try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(volume,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);}catch(_){}}
function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null;}}
function startMusic(){stopMusic();if(!musicOn)return;let n=0;const notes=[261.6,329.6,392,329.6,293.7,349.2,440,349.2];musicTimer=setInterval(()=>{if(musicOn&&!paused&&gameRunning)playTone(notes[n++%notes.length],.16,'triangle',.009);},330);}
function openLevels(){ updateLevelCards(); showScreen('levels'); }
function updateLevelCards(){
  const grid=$('levelGrid'); grid.innerHTML='';
  for(let n=1;n<=MAX_LEVEL;n++){
    const unlocked=n<=unlockedLevel;
    const card=document.createElement('button');
    card.className='level-card'+(n===currentLevel?' current':'')+(unlocked?' unlocked':'');
    card.disabled=!unlocked;
    card.innerHTML=`<strong>${unlocked?'LEVEL '+String(n).padStart(2,'0'):'🔒'}</strong><small>${n===20?'FINAL BOSS':n<=5?'EASY':n<=10?'NORMAL':n<=15?'HARD':'EXPERT'}</small>`;
    if(unlocked) card.addEventListener('click',()=>{currentLevel=n;startGame();});
    grid.appendChild(card);
  }
}
function drawCharacter(target,x,y,size,skin,direction='down'){
  // Original, toy-like arena fighter: oversized head, compact body and glossy 3D shading.
  const t=performance.now()/150;
  const bob=Math.sin(t+x*.025)*size*.018;
  const step=Math.sin(t*1.7+x*.02)*size*.035;
  const faceLight='#ffe0bd',faceShade='#bd8062';
  target.save();target.translate(x,y+bob);
  // soft ground shadow
  target.fillStyle='rgba(12,24,18,.30)';target.beginPath();target.ellipse(0,size*.34,size*.40,size*.15,0,0,Math.PI*2);target.fill();
  // little legs and chunky boots
  const bootGrad=target.createLinearGradient(0,size*.12,0,size*.42);bootGrad.addColorStop(0,'#65717b');bootGrad.addColorStop(.45,'#303b48');bootGrad.addColorStop(1,'#151d27');
  target.fillStyle=bootGrad;
  target.beginPath();target.ellipse(-size*.15+step,size*.27,size*.145,size*.13,-.12,0,Math.PI*2);target.ellipse(size*.15-step,size*.27,size*.145,size*.13,.12,0,Math.PI*2);target.fill();
  target.fillStyle='rgba(255,255,255,.35)';target.beginPath();target.ellipse(-size*.17+step,size*.235,size*.065,size*.025,-.15,0,Math.PI*2);target.ellipse(size*.13-step,size*.235,size*.065,size*.025,-.15,0,Math.PI*2);target.fill();
  // arms, gloves and sleeves
  const suit=target.createLinearGradient(-size*.34,-size*.05,size*.34,size*.29);suit.addColorStop(0,skin.accent);suit.addColorStop(.24,skin.color);suit.addColorStop(.72,skin.color);suit.addColorStop(1,'#172331');
  target.fillStyle=suit;target.beginPath();target.ellipse(-size*.32,size*.035+step*.35,size*.125,size*.205,-.32,0,Math.PI*2);target.ellipse(size*.32,size*.035-step*.35,size*.125,size*.205,.32,0,Math.PI*2);target.fill();
  const glove=target.createRadialGradient(-size*.34,-size*.01,1,-size*.34,size*.08,size*.12);glove.addColorStop(0,'#fff0d6');glove.addColorStop(1,'#bd8062');target.fillStyle=glove;target.beginPath();target.arc(-size*.35,size*.17+step*.35,size*.105,0,Math.PI*2);target.arc(size*.35,size*.17-step*.35,size*.105,0,Math.PI*2);target.fill();
  // compact rounded body with glossy highlight
  target.fillStyle=suit;target.beginPath();target.roundRect(-size*.265,-size*.055,size*.53,size*.43,size*.17);target.fill();
  target.fillStyle='rgba(255,255,255,.23)';target.beginPath();target.roundRect(-size*.205,-size*.025,size*.105,size*.31,size*.05);target.fill();
  target.fillStyle=skin.accent;target.beginPath();target.roundRect(-size*.22,size*.16,size*.44,size*.075,size*.035);target.fill();
  target.fillStyle='rgba(12,20,28,.28)';target.fillRect(-size*.20,size*.245,size*.40,size*.035);
  // oversized round face
  const head=target.createRadialGradient(-size*.12,-size*.34,size*.025,0,-size*.20,size*.34);head.addColorStop(0,faceLight);head.addColorStop(.72,'#e9b995');head.addColorStop(1,faceShade);target.fillStyle=head;
  target.beginPath();target.ellipse(0,-size*.205,size*.305,size*.30,0,0,Math.PI*2);target.fill();
  // ears
  target.fillStyle='#d59a79';target.beginPath();target.arc(-size*.285,-size*.19,size*.075,0,Math.PI*2);target.arc(size*.285,-size*.19,size*.075,0,Math.PI*2);target.fill();
  target.fillStyle='#f2c5a4';target.beginPath();target.arc(-size*.29,-size*.19,size*.035,0,Math.PI*2);target.arc(size*.29,-size*.19,size*.035,0,Math.PI*2);target.fill();
  // colorful cap / hair silhouette, distinct from the original game's exact character art
  const cap=target.createLinearGradient(0,-size*.55,0,-size*.16);cap.addColorStop(0,skin.accent);cap.addColorStop(.35,skin.hair);cap.addColorStop(1,skin.color);target.fillStyle=cap;
  target.beginPath();target.arc(0,-size*.265,size*.315,Math.PI,Math.PI*2);target.lineTo(size*.29,-size*.17);target.quadraticCurveTo(0,-size*.28,-size*.29,-size*.16);target.closePath();target.fill();
  // top tuft and side locks
  target.beginPath();target.moveTo(-size*.20,-size*.39);target.quadraticCurveTo(-size*.28,-size*.57,-size*.08,-size*.48);target.quadraticCurveTo(size*.03,-size*.62,size*.12,-size*.45);target.quadraticCurveTo(size*.27,-size*.52,size*.25,-size*.31);target.closePath();target.fill();
  // headband with a tiny center emblem
  target.fillStyle=skin.accent;target.beginPath();target.roundRect(-size*.27,-size*.295,size*.54,size*.07,size*.035);target.fill();
  target.fillStyle='rgba(255,255,255,.5)';target.fillRect(-size*.21,-size*.28,size*.16,size*.018);
  target.fillStyle='#fff2b2';target.beginPath();target.arc(0,-size*.26,size*.035,0,Math.PI*2);target.fill();
  // expressive eyes, pupils follow movement direction
  if(direction!=='up'){
    const look=direction==='left'?-.035:direction==='right'?.035:0;
    target.fillStyle='#fff';target.beginPath();target.ellipse(-size*.105,-size*.17,size*.073,size*.088,0,0,Math.PI*2);target.ellipse(size*.105,-size*.17,size*.073,size*.088,0,0,Math.PI*2);target.fill();
    target.fillStyle='#27313b';target.beginPath();target.arc(-size*.105+look,-size*.16,size*.041,0,Math.PI*2);target.arc(size*.105+look,-size*.16,size*.041,0,Math.PI*2);target.fill();
    target.fillStyle='#fff';target.beginPath();target.arc(-size*.12+look,-size*.18,size*.014,0,Math.PI*2);target.arc(size*.09+look,-size*.18,size*.014,0,Math.PI*2);target.fill();
    target.strokeStyle='#754d42';target.lineWidth=Math.max(1,size*.025);target.beginPath();target.arc(0,-size*.105,size*.062,.18,Math.PI-.18);target.stroke();
  }
  // cheek tint and shoulder badge
  target.fillStyle='rgba(238,112,104,.22)';target.beginPath();target.ellipse(-size*.19,-size*.095,size*.045,size*.025,0,0,Math.PI*2);target.ellipse(size*.19,-size*.095,size*.045,size*.025,0,0,Math.PI*2);target.fill();
  target.fillStyle=skin.accent;target.beginPath();target.arc(size*.205,size*.015,size*.06,0,Math.PI*2);target.fill();
  target.fillStyle='rgba(255,255,255,.65)';target.beginPath();target.arc(size*.185,-size*.005,size*.018,0,Math.PI*2);target.fill();
  target.restore();
}
function createSkinCards(){
  const grid=$('skinGrid'); grid.innerHTML='';
  skins.forEach((skin,index)=>{
    const card=document.createElement('button'); card.className='skin-card'+(index===selectedSkin?' selected':'');
    const owned=ownedSkins.includes(index),price=100+index*50;
    card.innerHTML=`<canvas width="110" height="110"></canvas><strong>${skin.name}</strong><small>${owned?'OWNED':`🪙 ${price} · LOCKED`}</small>`;
    drawCharacter(card.querySelector('canvas').getContext('2d'),55,58,66,skin);
    card.addEventListener('click',()=>{if(!owned){if(coins<price){$('selectedName').textContent=`Need ${price-coins} more coins to unlock ${skin.name}`;playTone(150,.15,'square');return;}coins-=price;ownedSkins.push(index);playSfx('unlock');}selectedSkin=index;persistSave();createSkinCards();updateMenuProgress();}); grid.appendChild(card);
  });
  $('selectedName').textContent='Selected: '+skins[selectedSkin].name;
}
function levelDifficulty(level){
  const tier=Math.floor((level-1)/5);
  return {
    tier,
    crateChance:Math.min(.49,.29+level*.009),
    botSpeed:Math.min(151,88+level*3.1),
    thinkTime:Math.max(.22,.78-level*.025),
    bombCooldown:Math.max(2.15,5.8-level*.17),
    botRange:Math.min(4,1+Math.floor((level-1)/6)),
    botBombs:level>=11?2:1
  };
}
function cellOpen(x,y){return x>0&&y>0&&x<COLS-1&&y<ROWS-1&&map[y][x]===0;}
function hasPathBetween(start,goal){
  const q=[start],seen=new Set([start.x+','+start.y]),dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  while(q.length){const p=q.shift();if(p.x===goal.x&&p.y===goal.y)return true;
    for(const [dx,dy] of dirs){const x=p.x+dx,y=p.y+dy,k=x+','+y;if(cellOpen(x,y)&&!seen.has(k)){seen.add(k);q.push({x,y});}}
  }return false;
}
function makeMap(){
  arenaTheme=Math.min(3,Math.floor((currentLevel-1)/5));
  const difficulty=levelDifficulty(currentLevel);
  const spawns=[{x:1,y:1},{x:COLS-2,y:1},{x:1,y:ROWS-2},{x:COLS-2,y:ROWS-2}];
  for(let attempt=0;attempt<15;attempt++){
    map=[];
    for(let y=0;y<ROWS;y++){
      map[y]=[];
      for(let x=0;x<COLS;x++){
        const border=x===0||y===0||x===COLS-1||y===ROWS-1;
        const pillar=x%2===0&&y%2===0;
        map[y][x]=(border||pillar)?1:0;
      }
    }
    for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++){
      if(map[y][x]!==0)continue;
      const safe=spawns.some(s=>Math.abs(s.x-x)<=1&&Math.abs(s.y-y)<=1);
      if(!safe&&Math.random()<difficulty.crateChance)map[y][x]=2;
    }
    // Clear the immediate spawn lanes and connect each spawn area to the arena.
    spawns.forEach(s=>{map[s.y][s.x]=0;if(s.x+1<COLS-1)map[s.y][s.x+1]=0;if(s.y+1<ROWS-1)map[s.y+1][s.x]=0;});
    if(hasPathBetween(spawns[0],spawns[1])&&hasPathBetween(spawns[0],spawns[2]))return;
  }
  // Fallback: leave a few central corridors open so bots cannot be sealed in.
  for(let y=1;y<ROWS-1;y++)map[y][6]=0;
  for(let x=1;x<COLS-1;x++)map[4][x]=0;
}
function createPlayer(){return{x:1.5*TILE,y:1.5*TILE,radius:16,speed:175,alive:true,skin:selectedSkin,direction:'down',maxBombs:1,bombRange:2,activeBombs:0,invulnerable:1.5,shield:0,specialBomb:false};}
function createBot(x,y,index,difficulty){
  const type=BOT_TYPES[index];
  const boss=currentLevel===20&&index===0;
  return {
    x:x*TILE+TILE/2,y:y*TILE+TILE/2,radius:16,
    speed:difficulty.botSpeed*(boss?1.12:1),alive:true,skin:type.skin,direction:'down',
    type:boss?'boss':type.type,typeName:boss?'BOSS':type.name,
    think:.2+Math.random()*.3,moveDirection:'left',bombCooldown:2+Math.random()*2,
    maxBombs:difficulty.botBombs+(boss?1:0),bombRange:difficulty.botRange+(boss?1:0),activeBombs:0,
    health:boss?3:1,maxHealth:boss?3:1,hitInvuln:0,thinkTime:difficulty.thinkTime,bombDelay:difficulty.bombCooldown
  };
}
function resetKeys(){Object.keys(keys).forEach(k=>keys[k]=false);bombKeyDown=false;document.querySelectorAll('.dir').forEach(b=>b.classList.remove('pressed'));}
function startGame(){
  if(animationId!==null)cancelAnimationFrame(animationId);stopMusic();
  const difficulty=levelDifficulty(currentLevel);
  makeMap();player=createPlayer();
  bots=[createBot(COLS-2,1,0,difficulty),createBot(1,ROWS-2,1,difficulty),createBot(COLS-2,ROWS-2,2,difficulty)];
  bombs=[];flames=[];powerups=[];gameRunning=true;paused=false;gameEnded=false;tauntCooldown=0;activeTaunt=null;
  pauseOverlay.classList.add('hidden');endOverlay.classList.add('hidden');$('nextBtn').classList.add('hidden');$('againBtn').classList.remove('hidden');
  resetKeys();showScreen('game');updateScore();$('levelText').textContent=`LEVEL ${currentLevel} / ${MAX_LEVEL}`;
  $('arenaName').textContent=['MEADOW','DESERT','FROSTLAND','LAVA CAVERN'][arenaTheme];lastTime=performance.now();startMusic();animationId=requestAnimationFrame(gameLoop);
}
function directionVector(dir){return dir==='up'?[0,-1]:dir==='down'?[0,1]:dir==='left'?[-1,0]:dir==='right'?[1,0]:[0,0];}
function tileOf(entity){return{x:Math.max(0,Math.min(COLS-1,Math.floor(entity.x/TILE))),y:Math.max(0,Math.min(ROWS-1,Math.floor(entity.y/TILE)))};}
function isBombAt(tx,ty){return bombs.some(b=>!b.exploded&&Math.floor(b.x/TILE)===tx&&Math.floor(b.y/TILE)===ty);}
function circleHitsWall(x,y,radius,entity){
  const points=[[x-radius,y-radius],[x+radius,y-radius],[x-radius,y+radius],[x+radius,y+radius]];
  for(const [px,py] of points){
    const tx=Math.floor(px/TILE),ty=Math.floor(py/TILE);
    if(tx<0||ty<0||tx>=COLS||ty>=ROWS||map[ty][tx]===1||map[ty][tx]===2)return true;
    const blocked=bombs.some(b=>{
      if(b.exploded||Math.floor(b.x/TILE)!==tx||Math.floor(b.y/TILE)!==ty)return false;
      const current=tileOf(entity);
      // Let the bomber leave the tile where their own bomb was placed, but never walk back through it.
      return !(b.owner===entity&&!b.leftByOwner);
    });
    if(blocked)return true;
  }
  return false;
}
function moveEntity(entity,dx,dy){
  if(!entity.alive)return;
  const nx=entity.x+dx;if(!circleHitsWall(nx,entity.y,entity.radius,entity))entity.x=nx;
  const ny=entity.y+dy;if(!circleHitsWall(entity.x,ny,entity.radius,entity))entity.y=ny;
}
function placeBomb(owner){
  if(!owner||!owner.alive||owner.activeBombs>=owner.maxBombs)return false;
  const tx=Math.floor(owner.x/TILE),ty=Math.floor(owner.y/TILE);
  if(bombs.some(b=>!b.exploded&&Math.floor(b.x/TILE)===tx&&Math.floor(b.y/TILE)===ty))return false;
  bombs.push({x:tx*TILE+TILE/2,y:ty*TILE+TILE/2,timer:2,range:owner.bombRange+(owner===player&&owner.specialBomb?2:0),owner,exploded:false,leftByOwner:false});if(owner===player){owner.specialBomb=false;stats.bombsPlaced++;recordMissionProgress('bombs',1);playSfx('bomb');if(stats.bombsPlaced>=50)unlockAchievement('bombMaster');}owner.activeBombs++;if(owner!==player)playTone(190,.1,'sawtooth');return true;
}
function blastCellsForBomb(bomb){
  const cx=Math.floor(bomb.x/TILE),cy=Math.floor(bomb.y/TILE),cells=[{x:cx,y:cy}],dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  for(const [dx,dy] of dirs)for(let i=1;i<=bomb.range;i++){
    const x=cx+dx*i,y=cy+dy*i;if(x<0||y<0||x>=COLS||y>=ROWS||map[y][x]===1)break;
    cells.push({x,y});if(map[y][x]===2)break;
  }
  return cells;
}
function explodeBomb(bomb){
  if(bomb.exploded)return;if(bomb.owner===player)playSfx('explosion');else playTone(95,.25,'sawtooth',.05);if(shakeOn)shakeTimer=.16;bomb.exploded=true;bomb.owner.activeBombs=Math.max(0,bomb.owner.activeBombs-1);
  const cells=blastCellsForBomb(bomb);
  for(const c of cells){
    if(map[c.y][c.x]===2){map[c.y][c.x]=0;if(Math.random()<.32)powerups.push({x:c.x*TILE+TILE/2,y:c.y*TILE+TILE/2,type:['range','speed','bomb','shield'][Math.floor(Math.random()*4)]});}
    flames.push({x:c.x*TILE+TILE/2,y:c.y*TILE+TILE/2,life:.72,maxLife:.72});
  }
  bombs=bombs.filter(b=>b!==bomb);
  for(const other of bombs)if(cells.some(c=>Math.floor(other.x/TILE)===c.x&&Math.floor(other.y/TILE)===c.y))other.timer=0;
}
function updateBombs(dt){for(const b of [...bombs]){if(!b.leftByOwner){const tx=Math.floor(b.x/TILE),ty=Math.floor(b.y/TILE);if(b.owner.x+b.owner.radius<tx*TILE||b.owner.x-b.owner.radius>(tx+1)*TILE||b.owner.y+b.owner.radius<ty*TILE||b.owner.y-b.owner.radius>(ty+1)*TILE)b.leftByOwner=true;}b.timer-=dt;if(b.timer<=0)explodeBomb(b);}flames.forEach(f=>f.life-=dt);flames=flames.filter(f=>f.life>0);}
function getDangerSet(){
  const danger=new Set();
  for(const f of flames)danger.add(Math.floor(f.x/TILE)+','+Math.floor(f.y/TILE));
  for(const b of bombs)for(const c of blastCellsForBomb(b))danger.add(c.x+','+c.y);
  return danger;
}
function bfsFirstDirection(start,goals,avoidDanger=false,danger=new Set()){
  const goalSet=new Set(goals.map(g=>g.x+','+g.y));
  const q=[{x:start.x,y:start.y,first:null}],seen=new Set([start.x+','+start.y]);
  const dirs=[['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]];
  while(q.length){const p=q.shift(),key=p.x+','+p.y;if(goalSet.has(key)&&p.first)return p.first;
    for(const [name,dx,dy] of dirs){const x=p.x+dx,y=p.y+dy,k=x+','+y;
      if(seen.has(k)||!cellOpen(x,y)||isBombAt(x,y)||(avoidDanger&&danger.has(k)))continue;
      seen.add(k);q.push({x,y,first:p.first||name});
    }
  }return null;
}
function isClearBombLane(bot,target){
  const a=tileOf(bot),b=tileOf(target);if(a.x!==b.x&&a.y!==b.y)return false;
  const distance=Math.abs(a.x-b.x)+Math.abs(a.y-b.y);if(distance>bot.bombRange)return false;
  const dx=Math.sign(b.x-a.x),dy=Math.sign(b.y-a.y);
  for(let i=1;i<distance;i++){const x=a.x+dx*i,y=a.y+dy*i;if(map[y][x]===1||map[y][x]===2)return false;}
  return true;
}
function nearestOpenGoalsAround(target){
  const t=tileOf(target),opts=[{x:t.x+1,y:t.y},{x:t.x-1,y:t.y},{x:t.x,y:t.y+1},{x:t.x,y:t.y-1}];
  return opts.filter(p=>cellOpen(p.x,p.y)&&!isBombAt(p.x,p.y));
}
function chooseBotDirection(bot,danger){
  const start=tileOf(bot),playerTile=tileOf(player);
  // Every personality first tries to escape a currently threatened tile.
  const threatened=danger.has(start.x+','+start.y);
  if(threatened){
    const safeGoals=[];
    for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++)if(cellOpen(x,y)&&!danger.has(x+','+y)&&!isBombAt(x,y))safeGoals.push({x,y});
    const escape=bfsFirstDirection(start,safeGoals,true,danger);if(escape)return escape;
  }
  const distance=Math.hypot(player.x-bot.x,player.y-bot.y);
  if(bot.type==='boss'){
    const mode=Math.floor(performance.now()/4500)%3;
    if(mode===2){const safe=[];for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++)if(cellOpen(x,y)&&!danger.has(x+','+y))safe.push({x,y});const escape=bfsFirstDirection(start,safe,true,danger);if(escape)return escape;}
    if(mode===1){const goals=nearestOpenGoalsAround(player);const trap=bfsFirstDirection(start,goals,false,danger);if(trap)return trap;}
    if(isClearBombLane(bot,player)&&distance<TILE*(bot.bombRange+.5)&&bot.bombCooldown<=0){if(placeBomb(bot)){bot.bombCooldown=bot.bombDelay;return randomOpenDirection(bot);}}
    return bfsFirstDirection(start,[playerTile],false,danger)||randomOpenDirection(bot);
  }
  if(bot.type==='hunter'){
    if(isClearBombLane(bot,player)&&distance<TILE*(bot.bombRange+.5)&&bot.bombCooldown<=0){
      if(placeBomb(bot)){bot.bombCooldown=bot.bombDelay;const escapeGoals=[];for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++)if(cellOpen(x,y)&&!danger.has(x+','+y))escapeGoals.push({x,y});const escape=bfsFirstDirection(start,escapeGoals,true,danger);if(escape)return escape;}
    }
    return bfsFirstDirection(start,[playerTile],false,danger)||randomOpenDirection(bot);
  }
  if(bot.type==='trapper'){
    if(isClearBombLane(bot,player)&&distance<TILE*(bot.bombRange+.7)&&bot.bombCooldown<=0){
      if(placeBomb(bot)){bot.bombCooldown=bot.bombDelay;const safe=[];for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++)if(cellOpen(x,y)&&!danger.has(x+','+y))safe.push({x,y});return bfsFirstDirection(start,safe,true,danger)||randomOpenDirection(bot);}
    }
    const goals=nearestOpenGoalsAround(player);return bfsFirstDirection(start,goals,false,danger)||randomOpenDirection(bot);
  }
  if(bot.type==='survivor'){
    const safeGoals=[];
    for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++)if(cellOpen(x,y)&&!danger.has(x+','+y)&&!isBombAt(x,y))safeGoals.push({x,y});
    // Prefer safe tiles farther from the player, but remain reachable.
    safeGoals.sort((a,b)=>Math.hypot(b.x-playerTile.x,b.y-playerTile.y)-Math.hypot(a.x-playerTile.x,a.y-playerTile.y));
    return bfsFirstDirection(start,safeGoals.slice(0,12),true,danger)||randomOpenDirection(bot);
  }
  return randomOpenDirection(bot);
}
function randomOpenDirection(bot){
  const choices=['up','down','left','right'].sort(()=>Math.random()-.5);
  for(const dir of choices){const [dx,dy]=directionVector(dir);if(!circleHitsWall(bot.x+dx*TILE*.65,bot.y+dy*TILE*.65,bot.radius,bot))return dir;}
  return bot.moveDirection||'left';
}
function updatePlayer(dt){
  if(!player.alive)return;
  if(player.invulnerable>0)player.invulnerable=Math.max(0,player.invulnerable-dt);
  if(tauntCooldown>0)tauntCooldown=Math.max(0,tauntCooldown-dt);
  if(activeTaunt){activeTaunt.timer-=dt;if(activeTaunt.timer<=0)activeTaunt=null;}
  let dx=(keys.right?1:0)-(keys.left?1:0),dy=(keys.down?1:0)-(keys.up?1:0);
  if(dx&&dy){dx*=.707;dy*=.707;}if(dx<0)player.direction='left';if(dx>0)player.direction='right';if(dy<0)player.direction='up';if(dy>0)player.direction='down';
  moveEntity(player,dx*player.speed*dt,dy*player.speed*dt);
}
function updateBots(dt){
  const danger=getDangerSet();
  for(const bot of bots){if(!bot.alive)continue;bot.think-=dt;bot.bombCooldown-=dt;if(bot.hitInvuln>0)bot.hitInvuln=Math.max(0,bot.hitInvuln-dt);
    if(bot.think<=0){bot.think=bot.thinkTime*(.75+Math.random()*.5);bot.moveDirection=chooseBotDirection(bot,danger);}
    const [dx,dy]=directionVector(bot.moveDirection);moveEntity(bot,dx*bot.speed*dt,dy*bot.speed*dt);
    if(dx)bot.direction=dx>0?'right':'left';if(dy)bot.direction=dy>0?'down':'up';
  }
}
function updateScore(){
  const alive=bots.filter(b=>b.alive).length;
  const boss=bots.find(b=>b.alive&&b.type==='boss');
  $('scoreText').textContent=boss?`BOSS HP: ${boss.health}/${boss.maxHealth} • ENEMIES: ${alive-1}`:`ENEMIES: ${alive}`;
}
function finishGame(won){
  if(gameEnded)return;gameEnded=true;gameRunning=false;resetKeys();
  if(won){
    stopMusic();awardProgress();playSfx('victory');
    if(currentLevel<MAX_LEVEL){const before=unlockedLevel;saveProgress();if(unlockedLevel>before)playSfx('unlock');$('endTitle').textContent=`LEVEL ${currentLevel} COMPLETE!`;$('endMessage').textContent=`Great work! Level ${currentLevel+1} is now unlocked.`;$('nextBtn').classList.remove('hidden');$('againBtn').classList.add('hidden');}
    else{$('endTitle').textContent='YOU ARE THE CHAMPION!';$('endMessage').textContent='You conquered all 20 levels. The arena is yours!';$('nextBtn').classList.add('hidden');$('againBtn').textContent='PLAY LEVEL 20 AGAIN';$('againBtn').classList.remove('hidden');saveProgress();}
  }else{stopMusic();playTone(110,.25,'sawtooth',.04);$('endTitle').textContent='GAME OVER';$('endMessage').textContent=`Level ${currentLevel} got you. Study the bots and try again!`;$('nextBtn').classList.add('hidden');$('againBtn').textContent='TRY AGAIN';$('againBtn').classList.remove('hidden');}
  endOverlay.classList.remove('hidden');
}
function checkHits(){
  for(const flame of flames){
    for(const character of [player,...bots]){
      if(!character.alive)continue;if(character===player&&player.invulnerable>0)continue;
      if(Math.hypot(character.x-flame.x,character.y-flame.y)<TILE*.42){
        if(character===player){if(character.shield>0){character.shield=0;character.invulnerable=.9;}else character.alive=false;}
        else if(character.hitInvuln<=0){if(character.health>1){character.health--;character.hitInvuln=.55;}else character.alive=false;}
      }
    }
  }
  for(const p of [...powerups])if(player.alive&&Math.hypot(player.x-p.x,player.y-p.y)<29){if(p.type==='range')player.bombRange=Math.min(6,player.bombRange+1);else if(p.type==='speed')player.speed=Math.min(245,player.speed+18);else if(p.type==='bomb')player.specialBomb=true;else if(p.type==='shield')player.shield=6;playSfx('collect');stats.powerups++;recordMissionProgress('powerups',1);powerups=powerups.filter(q=>q!==p);}
  updateScore();if(!player.alive)finishGame(false);else if(bots.every(b=>!b.alive))finishGame(true);
}
function drawTile(x,y){
  const px=x*TILE,py=y*TILE;
  const palettes=[
    {a:'#9bd66c',b:'#69ad4d',c:'#3d873d',line:'rgba(34,91,39,.32)'},
    {a:'#f3d18a',b:'#d5a85d',c:'#a8753e',line:'rgba(130,82,34,.30)'},
    {a:'#e5fbff',b:'#9edce9',c:'#5ba9c2',line:'rgba(45,122,153,.34)'},
    {a:'#b65e43',b:'#743c43',c:'#3e293c',line:'rgba(255,111,54,.34)'}
  ];
  const pal=palettes[arenaTheme]||palettes[0];
  const g=ctx.createLinearGradient(px,py,px+TILE,py+TILE);
  g.addColorStop(0,(x+y)%2?pal.a:pal.b);g.addColorStop(1,(x+y)%2?pal.b:pal.c);
  ctx.fillStyle=g;ctx.fillRect(px,py,TILE,TILE);
  ctx.save();
  if(arenaTheme===0){ // meadow: visible grass blades and tiny flowers
    for(let i=0;i<9;i++){const gx=px+5+((x*19+y*31+i*11)%49),gy=py+8+((x*13+y*23+i*17)%43);ctx.strokeStyle=pal.line;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(gx,gy+4);ctx.lineTo(gx-3,gy-3);ctx.moveTo(gx,gy+4);ctx.lineTo(gx+3,gy-4);ctx.stroke();}
    if((x*7+y*11)%9===0){ctx.fillStyle='#fff0a6';ctx.beginPath();ctx.arc(px+30,py+29,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e89c45';ctx.beginPath();ctx.arc(px+30,py+29,1.3,0,Math.PI*2);ctx.fill();}
  }else if(arenaTheme===1){ // desert: sandy ripples and pebbles
    ctx.strokeStyle='rgba(125,79,35,.24)';ctx.lineWidth=2;for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse(px+30,py+12+k*17,20+k*3,5,0,Math.PI*.08,Math.PI*.92);ctx.stroke();}
    for(let i=0;i<4;i++){ctx.fillStyle='rgba(119,78,43,.28)';ctx.beginPath();ctx.ellipse(px+9+((x*13+i*17)%42),py+8+((y*19+i*9)%42),2.5,1.5,.4,0,Math.PI*2);ctx.fill();}
  }else if(arenaTheme===2){ // frost: ice facets and snow sparkles
    ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px+10,py+8);ctx.lineTo(px+23,py+20);ctx.lineTo(px+18,py+34);ctx.moveTo(px+23,py+20);ctx.lineTo(px+38,py+15);ctx.stroke();
    if((x+y)%3===0){ctx.fillStyle='rgba(255,255,255,.8)';ctx.beginPath();ctx.arc(px+45,py+43,2.5,0,Math.PI*2);ctx.fill();}
  }else{ // lava: glowing fissures and ember specks
    ctx.strokeStyle='rgba(255,174,62,.72)';ctx.lineWidth=2.5;ctx.shadowColor='#ff5a20';ctx.shadowBlur=7;ctx.beginPath();ctx.moveTo(px+8,py+8);ctx.lineTo(px+21,py+19);ctx.lineTo(px+16,py+32);ctx.lineTo(px+31,py+42);ctx.lineTo(px+39,py+54);ctx.stroke();ctx.shadowBlur=0;
    if((x*3+y*5)%4===0){ctx.fillStyle='#ffb34e';ctx.beginPath();ctx.arc(px+45,py+12,2,0,Math.PI*2);ctx.fill();}
  }
  ctx.strokeStyle='rgba(255,255,255,.13)';ctx.strokeRect(px+1,py+1,TILE-2,TILE-2);ctx.restore();
}
function drawWall(x,y){
  const px=x*TILE,py=y*TILE;
  const stone=[['#b7d39a','#547b4c','#294d36'],['#f0c77e','#b47a43','#71472f'],['#e9fcff','#83bdcf','#477e9c'],['#b66b50','#653d49','#352b43']][arenaTheme]||['#b7d39a','#547b4c','#294d36'];
  ctx.save();ctx.shadowColor='rgba(15,20,25,.42)';ctx.shadowBlur=8;ctx.shadowOffsetY=5;
  const g=ctx.createLinearGradient(px,py,px+TILE,py+TILE);g.addColorStop(0,stone[0]);g.addColorStop(.5,stone[1]);g.addColorStop(1,stone[2]);ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(px+3,py+3,TILE-6,TILE-8,9);ctx.fill();ctx.shadowColor='transparent';
  ctx.fillStyle='rgba(255,255,255,.32)';ctx.beginPath();ctx.roundRect(px+7,py+6,TILE-14,8,4);ctx.fill();
  ctx.strokeStyle=arenaTheme===2?'rgba(255,255,255,.6)':arenaTheme===3?'rgba(255,155,75,.48)':'rgba(30,35,30,.35)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+15,py+24);ctx.lineTo(px+27,py+19);ctx.lineTo(px+39,py+27);ctx.stroke();ctx.restore();
}
function drawCrate(x,y){
  const px=x*TILE,py=y*TILE;
  const woods=[['#e8b66c','#a9632d','#633b24'],['#d9a052','#86502c','#57351f'],['#a9dce8','#4e91aa','#31576e'],['#e27b45','#873c35','#462c3c']][arenaTheme]||['#e8b66c','#a9632d','#633b24'];
  ctx.save();ctx.shadowColor='rgba(20,15,10,.42)';ctx.shadowBlur=8;ctx.shadowOffsetY=5;
  const g=ctx.createLinearGradient(px+5,py+5,px+TILE-5,py+TILE);g.addColorStop(0,woods[0]);g.addColorStop(.55,woods[1]);g.addColorStop(1,woods[2]);ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(px+5,py+5,TILE-10,TILE-12,6);ctx.fill();ctx.shadowColor='transparent';
  ctx.strokeStyle=arenaTheme===2?'#d7f8ff':arenaTheme===3?'#542c36':'#70401f';ctx.lineWidth=5;ctx.strokeRect(px+12,py+12,TILE-24,TILE-26);ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(px+13,py+13);ctx.lineTo(px+TILE-13,py+TILE-15);ctx.moveTo(px+TILE-13,py+13);ctx.lineTo(px+13,py+TILE-15);ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.32)';ctx.fillRect(px+9,py+8,TILE-18,3);ctx.restore();
}
function drawArena(){
  const backdrops=['#477d3e','#b9854b','#5e9eb6','#382b3b'];
  ctx.fillStyle=backdrops[arenaTheme]||backdrops[0];ctx.fillRect(0,0,W,H);
  // Distinct decorative perimeter makes each world visibly different at a glance.
  const trims=[['#d7ef9c','#376f3b'],['#ffe0a0','#8b592f'],['#e8fbff','#397b9a'],['#ff9a55','#4b2638']][arenaTheme];
  ctx.fillStyle=trims[0];ctx.fillRect(0,0,W,7);ctx.fillRect(0,H-7,W,7);ctx.fillRect(0,0,7,H);ctx.fillRect(W-7,0,7,H);
  for(let x=18;x<W-12;x+=42){ctx.fillStyle=trims[1];ctx.beginPath();ctx.arc(x,3,3,0,Math.PI*2);ctx.arc(x,H-3,3,0,Math.PI*2);ctx.fill();}
  for(let y=18;y<H-12;y+=42){ctx.fillStyle=trims[1];ctx.beginPath();ctx.arc(3,y,3,0,Math.PI*2);ctx.arc(W-3,y,3,0,Math.PI*2);ctx.fill();}
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){drawTile(x,y);if(map[y][x]===1)drawWall(x,y);if(map[y][x]===2)drawCrate(x,y);}
}
function drawBomb(b){
  const pulse=1+Math.sin(performance.now()/100)*.045;ctx.save();ctx.translate(b.x,b.y);ctx.scale(pulse,pulse);ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(2,17,21,8,0,0,Math.PI*2);ctx.fill();
  const metal=ctx.createRadialGradient(-8,-11,2,2,1,25);metal.addColorStop(0,'#8997a2');metal.addColorStop(.3,'#3d4b58');metal.addColorStop(1,'#111923');ctx.fillStyle=metal;ctx.beginPath();ctx.arc(0,1,20,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.38)';ctx.beginPath();ctx.ellipse(-8,-8,5,8,-.7,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d5b17a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(4,-17);ctx.quadraticCurveTo(10,-30,17,-24);ctx.stroke();
  ctx.fillStyle=b.timer<.7?'#ff3b22':'#ffcf4b';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=13;ctx.beginPath();ctx.arc(17,-24,5,0,Math.PI*2);ctx.fill();ctx.restore();
}
function drawFlames(){
  for(const f of flames){const a=f.life/f.maxLife,r=27+(1-a)*13,wiggle=Math.sin(performance.now()/35+f.x)*3;ctx.save();ctx.globalAlpha=a;
    const glow=ctx.createRadialGradient(f.x,f.y,2,f.x,f.y,r*1.5);glow.addColorStop(0,'rgba(255,255,190,.9)');glow.addColorStop(.35,'rgba(255,156,25,.7)');glow.addColorStop(1,'rgba(255,50,15,0)');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(f.x,f.y,r*1.5,0,Math.PI*2);ctx.fill();
    for(const [color,scale] of [['#ed3b18',1],['#ff9d22',.72],['#fff0a0',.38]]){ctx.fillStyle=color;ctx.beginPath();ctx.arc(f.x+wiggle*.2,f.y,r*scale,0,Math.PI*2);ctx.fill();}ctx.restore();}
}
function drawPowerups(){for(const p of powerups){const bob=Math.sin(performance.now()/180+p.x)*3;ctx.save();ctx.translate(p.x,p.y+bob);ctx.shadowColor='#fff2a0';ctx.shadowBlur=14;ctx.fillStyle='#fff7d2';ctx.beginPath();ctx.arc(0,0,17,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.font='22px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(({range:'🔥',speed:'⚡',bomb:'💣',shield:'🛡️'})[p.type]||'✨',0,1);ctx.restore();}}
function drawTauntBubble(x,y,message){ctx.save();ctx.font='bold 13px Arial';const width=ctx.measureText(message).width+24;ctx.fillStyle='#fff';ctx.strokeStyle='#263c4a';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(x-width/2,y-24,width,32,9);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(x-7,y+8);ctx.lineTo(x+7,y+8);ctx.lineTo(x,y+17);ctx.closePath();ctx.fill();ctx.fillStyle='#172432';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(message,x,y-8);ctx.restore();}
function drawCharacters(){
  if(player&&player.alive){if(player.shield>0){ctx.save();ctx.strokeStyle='rgba(100,225,255,.9)';ctx.lineWidth=4;ctx.shadowColor='#55ddff';ctx.shadowBlur=16;ctx.beginPath();ctx.arc(player.x,player.y,30+Math.sin(performance.now()/100)*2,0,Math.PI*2);ctx.stroke();ctx.restore();}if(!(player.invulnerable>0&&Math.floor(performance.now()/100)%2===0))drawCharacter(ctx,player.x,player.y,48,skins[player.skin],player.direction);if(activeTaunt)drawTauntBubble(player.x,player.y-55,activeTaunt.text);}
  for(const bot of bots)if(bot.alive){drawCharacter(ctx,bot.x,bot.y,48,skins[bot.skin],bot.direction);if(bot.type==='boss'){ctx.fillStyle='#ff5d5d';ctx.font='bold 10px Orbitron, sans-serif';ctx.textAlign='center';ctx.fillText('BOSS',bot.x,bot.y-38);ctx.fillStyle='#222';ctx.fillRect(bot.x-18,bot.y-33,36,5);ctx.fillStyle='#ff5d5d';ctx.fillRect(bot.x-18,bot.y-33,36*(bot.health/bot.maxHealth),5);}}
}
function drawAtmosphere(){
  // Lightweight animated particles make each arena feel alive without covering gameplay.
  const t=performance.now()/1000;
  ctx.save();
  for(let i=0;i<30;i++){
    const seed=i*97.31;
    const x=(seed*13.7+t*(arenaTheme===1?9:arenaTheme===3?5:2.5))%W;
    const y=(seed*7.9+t*(arenaTheme===2?17:arenaTheme===3?-13:5)+H*2)%H;
    const pulse=.45+.45*Math.sin(t*2.2+i*1.7);
    if(arenaTheme===0){
      ctx.globalAlpha=.22+pulse*.48;ctx.fillStyle=i%3===0?'#fff4a6':'#e7ff8c';ctx.shadowColor='#eaff8b';ctx.shadowBlur=8;
      ctx.beginPath();ctx.arc(x,y,1.2+(i%3)*.45,0,Math.PI*2);ctx.fill();
    }else if(arenaTheme===1){
      ctx.globalAlpha=.12+pulse*.2;ctx.fillStyle='#fff0c2';ctx.shadowBlur=0;
      ctx.beginPath();ctx.ellipse(x,y,2.5+(i%3),1.2,Math.sin(t+i),0,Math.PI*2);ctx.fill();
    }else if(arenaTheme===2){
      ctx.globalAlpha=.25+pulse*.5;ctx.fillStyle='#fff';ctx.shadowColor='#d9faff';ctx.shadowBlur=7;
      ctx.beginPath();ctx.arc(x,y,1.2+(i%4)*.35,0,Math.PI*2);ctx.fill();
      if(i%5===0){ctx.strokeStyle='rgba(255,255,255,.65)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();}
    }else{
      ctx.globalAlpha=.2+pulse*.55;ctx.fillStyle=i%4===0?'#fff0a0':'#ff8a38';ctx.shadowColor='#ff5a20';ctx.shadowBlur=10;
      ctx.beginPath();ctx.arc(x,y,1.5+(i%3)*.55,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
} 
function drawGame(){ctx.clearRect(0,0,W,H);ctx.save();if(shakeOn&&shakeTimer>0)ctx.translate((Math.random()-.5)*7,(Math.random()-.5)*7);drawArena();drawAtmosphere();bombs.forEach(drawBomb);drawPowerups();drawCharacters();drawFlames();ctx.restore();}
function gameLoop(time){if(!gameRunning||paused)return;const dt=Math.min((time-lastTime)/1000,.04);lastTime=time;shakeTimer=Math.max(0,shakeTimer-dt);updatePlayer(dt);if(player&&player.shield>0)player.shield=Math.max(0,player.shield-dt);updateBots(dt);updateBombs(dt);checkHits();drawGame();if(gameRunning&&!paused)animationId=requestAnimationFrame(gameLoop);}
function useTaunt(){if(!gameRunning||paused||gameEnded||!player?.alive||tauntCooldown>0)return;activeTaunt={text:tauntMessages[Math.floor(Math.random()*tauntMessages.length)],timer:1.8};tauntCooldown=3;playTone(520,.08,'triangle');}
function returnToMenu(){gameRunning=false;paused=false;gameEnded=true;stopMusic();if(animationId!==null)cancelAnimationFrame(animationId);resetKeys();pauseOverlay.classList.add('hidden');endOverlay.classList.add('hidden');showScreen('menu');}
function pauseGame(){if(!gameRunning||gameEnded)return;paused=true;stopMusic();pauseOverlay.classList.remove('hidden');resetKeys();}
function resumeGame(){if(!gameRunning||gameEnded)return;paused=false;pauseOverlay.classList.add('hidden');lastTime=performance.now();startMusic();animationId=requestAnimationFrame(gameLoop);}

$('playBtn').addEventListener('click',()=>{currentLevel=Math.min(unlockedLevel,MAX_LEVEL);startGame();});
$('levelsBtn').addEventListener('click',()=>showScreen('worldmap'));
$('worldMapQuickBtn').addEventListener('click',()=>showScreen('worldmap'));
$('achievementsBtn').addEventListener('click',()=>showScreen('achievements'));
$('missionsBtn').addEventListener('click',()=>showScreen('missions'));
$('worldMapBack').addEventListener('click',()=>showScreen('menu'));
$('achievementsBack').addEventListener('click',()=>showScreen('menu'));
$('missionsBack').addEventListener('click',()=>showScreen('menu'));

$('levelBack').addEventListener('click',()=>showScreen('menu'));
$('skinsBtn').addEventListener('click',()=>{createSkinCards();showScreen('skins');});
$('skinBack').addEventListener('click',()=>showScreen('menu'));
$('skinPlay').addEventListener('click',()=>{currentLevel=Math.min(unlockedLevel,MAX_LEVEL);startGame();});
$('pauseBtn').addEventListener('click',pauseGame);$('exitBtn').addEventListener('click',returnToMenu);$('resumeBtn').addEventListener('click',resumeGame);
$('restartBtn').addEventListener('click',startGame);$('menuBtn').addEventListener('click',returnToMenu);$('againBtn').addEventListener('click',startGame);$('endMenuBtn').addEventListener('click',returnToMenu);
$('nextBtn').addEventListener('click',()=>{if(currentLevel<MAX_LEVEL){currentLevel++;startGame();}});
document.addEventListener('keydown',e=>{
  const k=e.key;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(k))e.preventDefault();
  if(!gameRunning||paused||gameEnded)return;
  if(k==='ArrowUp')keys.up=true;if(k==='ArrowDown')keys.down=true;if(k==='ArrowLeft')keys.left=true;if(k==='ArrowRight')keys.right=true;
  if(k.toLowerCase()==='a'&&!bombKeyDown){bombKeyDown=true;placeBomb(player);}if(k.toLowerCase()==='t')useTaunt();
});
document.addEventListener('keyup',e=>{if(e.key==='ArrowUp')keys.up=false;if(e.key==='ArrowDown')keys.down=false;if(e.key==='ArrowLeft')keys.left=false;if(e.key==='ArrowRight')keys.right=false;if(e.key.toLowerCase()==='a')bombKeyDown=false;});
window.addEventListener('blur',resetKeys);
document.querySelectorAll('.dir').forEach(button=>{
  const dir=button.dataset.dir;
  const press=e=>{e.preventDefault();if(!gameRunning||paused||gameEnded)return;keys[dir]=true;button.classList.add('pressed');try{button.setPointerCapture(e.pointerId);}catch(_){}};
  const release=e=>{e.preventDefault();keys[dir]=false;button.classList.remove('pressed');};
  button.addEventListener('pointerdown',press);button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
});
$('bombBtn').addEventListener('pointerdown',e=>{e.preventDefault();if(gameRunning&&!paused&&!gameEnded)placeBomb(player);});
$('tauntBtn').addEventListener('pointerdown',e=>{e.preventDefault();useTaunt();});
applyTheme();makeMap();ensureDailyMissions();createSkinCards();updateLevelCards();updateMenuProgress();updateWallet();showScreen('menu');drawGame();

// Settings and local save controls
$('settingsBtn').addEventListener('click',()=>{applyTheme();$('soundToggle').checked=soundOn;$('musicToggle').checked=musicOn;$('shakeToggle').checked=shakeOn;showScreen('settings');});
$('settingsBack').addEventListener('click',()=>showScreen('menu'));
$('themeToggle').addEventListener('click',()=>{themeMode=themeMode==='light'?'dark':'light';applyTheme();persistSave();});
$('soundToggle').addEventListener('change',e=>{soundOn=e.target.checked;persistSave();if(soundOn)playTone(600,.1);});
$('musicToggle').addEventListener('change',e=>{musicOn=e.target.checked;persistSave();if(musicOn&&gameRunning&&!paused)startMusic();else stopMusic();});
$('shakeToggle').addEventListener('change',e=>{shakeOn=e.target.checked;persistSave();});
$('resetSaveBtn').addEventListener('click',()=>{if(confirm('Reset all local progress, coins, XP, achievements and missions?')){localStorage.removeItem('bomberArenaSave');unlockedLevel=1;coins=0;xp=0;ownedSkins=[0];selectedSkin=0;stats={wins:0,bombsPlaced:0,powerups:0,completedLevels:0};achievements={firstVictory:false,bombMaster:false,worldConqueror:false};dailyMissions=null;ensureDailyMissions();persistSave();updateLevelCards();createSkinCards();showScreen('menu');}});