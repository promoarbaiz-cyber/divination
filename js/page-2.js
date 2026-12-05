
/* Navegación por pestañas */
(()=>{
  const TABS=['tirada','guardadas','plan','mazo','aciertos','ajustes'];
  const btns=[...document.querySelectorAll('.tabbar [data-tab]')];
  const ms=document.getElementById('minisum');
  function show(k,focus){if(!TABS.includes(k))k='tirada';
    TABS.forEach(x=>{document.getElementById('pane-'+x).hidden=x!==k});
    btns.forEach(b=>{const on=b.dataset.tab===k;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;if(on&&focus)b.focus()});
    ms.hidden=k==='tirada'||k==='ajustes';if(k==='guardadas'){try{renderSavedTab()}catch(e){console.error(e)}}
    try{localStorage.setItem('divTab',k)}catch(e){}
    try{history.replaceState(null,'','#'+k)}catch(e){}
  }
  btns.forEach((b,i)=>{b.addEventListener('click',()=>{show(b.dataset.tab);window.scrollTo({top:0})});
    b.addEventListener('keydown',e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){e.preventDefault();show(btns[(i+d+btns.length)%btns.length].dataset.tab,true)}})});
  ms.querySelector('[data-go]').addEventListener('click',()=>{show('tirada');window.scrollTo({top:0})});
  // "Usar" en el mazo y "Usar esta tirada" en el plan llevan a la pestaña Tirada
  document.addEventListener('click',e=>{if(e.target.closest('#tbody button[data-k],#plan button[data-i],#sglist button.sgopen'))show('tirada')},true);
  const sync=()=>{const g=document.getElementById('gpct'),tt=document.getElementById('tot'),tg=document.getElementById('target');
    document.getElementById('ms-p').textContent=g?g.textContent:'–';document.getElementById('ms-e').textContent=tt?tt.textContent:'–';
    document.getElementById('ms-t').textContent=tg?tg.value:'–';const pt=document.getElementById('plantgt');if(pt&&tg)pt.textContent=tg.value};
  try{new MutationObserver(sync).observe(document.getElementById('gpct'),{childList:true,characterData:true,subtree:true})}catch(e){}
  document.getElementById('target').addEventListener('input',sync);sync();
  let start=(location.hash||'').slice(1);if(!TABS.includes(start)){try{start=localStorage.getItem('divTab')||'tirada'}catch(e){start='tirada'}}
  show(start);
})();
