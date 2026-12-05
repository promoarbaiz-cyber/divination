// Generado por tools/build_app.py desde LOADER: no editar a mano.
window.__DIV_RUN=function(){return (async()=>{
const SL=ms=>new Promise(r=>setTimeout(r,ms));
const box=document.createElement('div');
box.setAttribute('style','position:fixed;inset:16px;z-index:2147483647;background:#0d1030;color:#e9e7f7;font:14px/1.4 system-ui,sans-serif;padding:18px;border:2px solid #d9b25f;border-radius:14px;overflow:auto;display:flex;flex-direction:column;gap:10px');
box.innerHTML='<b style="color:#f0d48f;font-size:16px">Simulador Divination · carga de cuenta</b><div id="dvs">Iniciando…</div>';
document.body.appendChild(box);
const say=t=>{box.querySelector('#dvs').textContent=t};
const close=()=>{const b=document.createElement('button');b.textContent='Cerrar';b.setAttribute('style','align-self:flex-start;background:#d9b25f;color:#0d1030;border:0;border-radius:8px;padding:6px 14px;font-weight:700;cursor:pointer');b.onclick=()=>box.remove();box.appendChild(b)};
try{
 const m=location.pathname.match(/my-club\/([^/?#]+)/);
 let slug=window.__DIV_SLUG||prompt('Tu nombre de usuario de Sorare (aparece en la dirección de tu club: sorare.com/football/my-club/ESTE-NOMBRE):',m?m[1]:'');
 if(!slug){box.remove();return}
 slug=String(slug).trim().toLowerCase().replace(/^.*my-club\//,'').replace(/[/?#].*$/,'');
 const LIMIT=window.__DIV_LIMIT||0;
 const g=async(q,v)=>{for(let t=0;t<8;t++){try{const r=await fetch(window.DIV_API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:q,variables:v})});if(r.status===429){say('Sorare pidió esperar un momento… (sigue solo)');await SL(20000);continue}const j=await r.json();if(j.data)return j.data;const code=j.errors&&j.errors[0]&&j.errors[0].extensions&&j.errors[0].extensions.code;if(code==='NOT_FOUND'||code==='UNPROCESSABLE_ENTITY')return{__err:code}}catch(e){}await SL(4000)}return null};
 const u=await g('query($s:String!){ user(slug:$s){ slug nickname } }',{s:slug});
 if(!u||u.__err||!u.user){say('No encontré el usuario "'+slug+'". Revisa el nombre en la dirección de tu club.');close();return}
 const nick=u.user.nickname||slug;
 const P={Goalkeeper:'POR',Defender:'DEF',Midfielder:'MED',Forward:'DEL'};
 const LG={'Primera División':'LL','Premier League':'PL','Bundesliga':'BL','Ligue 1':'L1'};
 const RK=e=>/legendary/.test(e)?5:/eclipse|holo_variant/.test(e)?4:/four_suits|shiny_variant/.test(e)?3:/holo/.test(e)?2:/shiny/.test(e)?1:0;
 const best={};let after=null,seen=0;
 for(let p=0;p<120;p++){
  const d=await g('query($s:String!,$a:String){ user(slug:$s){ cards(first:25, after:$a){ pageInfo{ hasNextPage endCursor } nodes{ slug rarityTyped sport cardEditionName anyPositions anyPlayer{ displayName anyPositions ... on Player { activeClub{ name domesticLeague{ name } } activeNationalTeam{ name } } } } } } }',{s:slug,a:after});
  if(!d||d.__err){say('Sorare no respondió al leer la colección. Inténtalo de nuevo en unos minutos.');close();return}
  const c=d.user.cards;
  c.nodes.forEach(n=>{seen++;if(n.rarityTyped!=='common'||(n.sport&&n.sport!=='FOOTBALL'))return;const pl=n.anyPlayer||{};const pos=P[(n.anyPositions||[])[0]]||P[(pl.anyPositions||[])[0]];if(!pos||!pl.displayName)return;
   const club=(pl.activeClub&&pl.activeClub.name)||'';const key=pl.displayName.trim()+' ('+(club||'sin club')+')';
   if(!best[key]||RK(n.cardEditionName||'')>RK(best[key].e))best[key]={s:n.slug,e:n.cardEditionName||'',name:pl.displayName.trim(),pos,club,lg:LG[pl.activeClub&&pl.activeClub.domesticLeague&&pl.activeClub.domesticLeague.name]||'',nat:(pl.activeNationalTeam&&pl.activeNationalTeam.name)||''}});
  say('Leyendo tu colección… '+seen+' cartas revisadas');
  if(!c.pageInfo.hasNextPage)break;after=c.pageInfo.endCursor;await SL(1200);
 }
 let cards=Object.values(best);if(LIMIT)cards=cards.slice(0,LIMIT);
 if(!cards.length){say('Esta cuenta no tiene cartas de fútbol del Set (Common). Nada que cargar.');close();return}
 const QS='query($s:[String!]!){ anyCards(slugs:$s){ slug anyPlayer{ ... on Player { playingStatus activeInjuries{ expectedEndDate } activeSuspensions{ reason } l5:averageScore(type: LAST_FIVE_SO5_AVERAGE_SCORE) l15:averageScore(type: LAST_FIFTEEN_SO5_AVERAGE_SCORE) l40:averageScore(type: LAST_FORTY_SO5_AVERAGE_SCORE) so5Scores(last:10){ score game{ date } } odds:nextClassicFixturePlayingStatusOdds{ starterOddsBasisPoints } proj:nextClassicFixtureProjectedScore activeClub{ name } } } } }';
 const det={};
 for(let i=0;i<cards.length;i+=4){const d=await g(QS,{s:cards.slice(i,i+4).map(c=>c.s)});if(d)d.anyCards.forEach(c=>det[c.slug]=c.anyPlayer);say('Descargando estadísticas… '+Math.min(i+4,cards.length)+' de '+cards.length+' (tarda unos minutos, no cierres esta pestaña)');await SL(2500)}
 const T='... on Club { name } ... on NationalTeam { name }';
 const QF='query($s:[String!]!){ anyCards(slugs:$s){ slug anyPlayer{ ... on Player { activeClub{ name upcomingGames(first:5){ date competition{ name } homeTeam{ '+T+' } awayTeam{ '+T+' } } } } } } }';
 const COMP={'Primera División':'LaLiga','Premier League':'Premier','Bundesliga':'Bundesliga','Ligue 1':'Ligue 1','UEFA Champions League':'Champions','UEFA Europa League':'Europa League','UEFA Europa Conference League':'Conference','UEFA Conference League':'Conference'};
 const rep={};cards.forEach(c=>{const p=det[c.s];const cl=(p&&p.activeClub&&p.activeClub.name)||c.club;if(cl&&!rep[cl])rep[cl]=c.s});
 const reps=Object.entries(rep),fx={};
 for(let i=0;i<reps.length;i+=2){const d=await g(QF,{s:reps.slice(i,i+2).map(x=>x[1])});if(d)d.anyCards.forEach(c=>{const cl=c.anyPlayer&&c.anyPlayer.activeClub;if(!cl)return;fx[cl.name]=(cl.upcomingGames||[]).map(x=>{const h=x.homeTeam&&x.homeTeam.name,a=x.awayTeam&&x.awayTeam.name,home=h===cl.name,dt=new Date(x.date);return String(dt.getUTCDate()).padStart(2,'0')+'/'+String(dt.getUTCMonth()+1).padStart(2,'0')+','+(home?'L':'V')+','+(home?a:h)+','+(COMP[x.competition&&x.competition.name]||(x.competition&&x.competition.name)||'')+','+(isNaN(dt)?'':dt.toISOString().slice(0,16)+'Z')}).join(';')});say('Descargando calendario… '+Math.min(i+2,reps.length)+' de '+reps.length+' clubes');await SL(2500)}
 const ST={STARTER:'Titular',REGULAR:'Regular',SUBSTITUTE:'Suplente',SUPER_SUBSTITUTE:'Súper suplente',NOT_PLAYING:'No juega',RETIRED:'Retirado'};
 const clean=x=>String(x||'').replace(/[|\n\r]/g,' ');
 const out=['DIVX1|'+clean(slug)+'|'+clean(nick)+'|'+new Date().toISOString()];
 cards.forEach(c=>{const p=det[c.s];if(!p)return;const cl=(p.activeClub&&p.activeClub.name)||c.club;const first=(fx[cl]||'').split(';')[0];let nd=null;
  if(first){const [dd,mm]=first.split(',')[0].split('/');const now=new Date();nd=new Date(Date.UTC(now.getUTCFullYear()+((+mm<now.getUTCMonth()+1-6)?1:0),+mm-1,+dd))}
  let st=ST[p.playingStatus]||p.playingStatus||'';const inj=p.activeInjuries||[];if(inj.length){const ends=inj.map(x=>x.expectedEndDate?new Date(x.expectedEndDate):null);if(ends.some(e=>!e||!nd||e>=nd))st='Lesionado'}
  if((p.activeSuspensions||[]).length)st='Sancionado';
  const sc=(p.so5Scores||[]).map(x=>Math.round(x.score));const apps=sc.filter(x=>x>0).length;
  const ed='SHOFEL'[RK(c.e)];const od=(p.odds&&p.odds.starterOddsBasisPoints!=null)?Math.round(p.odds.starterOddsBasisPoints/100):'';const pj=p.proj!=null?Math.round(p.proj):'';
  const ld=(p.so5Scores&&p.so5Scores[0]&&p.so5Scores[0].game&&p.so5Scores[0].game.date)?p.so5Scores[0].game.date.slice(0,10):'';
  out.push(['C',clean(c.name),c.pos,clean(cl),c.lg,clean(c.nat),st,apps,Math.round(p.l5||0),Math.round(p.l15||0),Math.round(p.l40||0),sc.slice(0,5).join(' '),ed,od,pj,ld].join('|'))});
 Object.entries(fx).forEach(([k,v])=>out.push('F|'+clean(k)+'|'+v));
 const text=out.join('\n');
 say('Listo: '+(out.length-1-Object.keys(fx).length)+' cartas de '+nick+'. Copia el texto y pégalo en el simulador, en "Agregar otra cuenta".');
 const ta=document.createElement('textarea');ta.value=text;ta.readOnly=true;ta.setAttribute('style','flex:1;min-height:180px;width:100%;box-sizing:border-box;background:#151a45;color:#e9e7f7;border:1px solid #2e3570;border-radius:8px;font:12px monospace');
 const cp=document.createElement('button');cp.textContent='Copiar texto';cp.setAttribute('style','align-self:flex-start;background:#d9b25f;color:#0d1030;border:0;border-radius:8px;padding:8px 16px;font-weight:700;cursor:pointer');
 cp.onclick=async()=>{try{await navigator.clipboard.writeText(text);cp.textContent='Copiado ✓'}catch(e){ta.select();document.execCommand('copy');cp.textContent='Copiado ✓'}};
 box.appendChild(cp);box.appendChild(ta);close();window.__DIV_OUT=text;
}catch(e){say('Algo falló: '+e);close()}
})()};
