GameStudio.boot();
if (GameStudio.preview) {
  const announce = (type, extra={}) => parent.postMessage({studio:1,type,...extra}, location.origin);
  let lastScene = '', lastLine = '', audition;
  localStorage.setItem('cr_unlocked', JSON.stringify([...Object.keys(SCRIPT),'done','vardbond','maribond','sealed']));
  Board.party.postgame.started = true; Board.party.postgame.progress = 8;
  Board.saveParty();
  document.getElementById('gate').remove(); document.getElementById('title').style.display='none';
  function clear() {
    audition?.remove(); audition=null;
    if(Panel.isOpen()) Panel.close();
    Engine.stop(); Board.stop(); World.close(); Engine.resetStage();
  }
  addEventListener('message', async e=>{
    if(e.source!==parent || e.origin!==location.origin || e.data?.type!=='studio-preview') return;
    const {patch,scene,run} = e.data;
    try {
      GameStudio.apply(patch);
      const key = JSON.stringify([scene,run,scene.tab==='battle'?patch.stages?.[scene.id]:null]);
      const line = JSON.stringify(patch.lines?.[scene.id+':'+scene.line]);
      if (key!==lastScene || (scene.tab==='story' && line!==lastLine)) {
        clear(); lastScene=key; lastLine=line;
        if(scene.tab==='battle'){
          const conf = [BOARDS,GUARDIAN_STAGES,FREE_STAGES,SIDE_QUESTS,RESTORATION_STAGES].map(c=>c[scene.id]).find(Boolean);
          if(!conf) throw Error('戦場を読み込めませんでした');
          Engine.setBg(conf.theme?.bg || 'teal',conf.theme?.preset || 'dim');
          await Board.start({...conf,difficulty:scene.difficulty,chapterGate:null,resultLabel:'地図へ'},()=>World.open());
        } else if(scene.tab==='map') {
          Board.party.pos=scene.id; Board.saveParty(); World.open(); document.getElementById('wmPanel').classList.add('hidden');
        } else if(scene.tab==='mini') {
          World.open(); Minigames.start(scene.id,scene.difficulty);
        } else if(scene.tab==='story') {
          Engine.rehearse(scene.id,scene.line);
        } else if(scene.tab==='art') {
          Engine.setBg('stars','night');
          audition=document.createElement('canvas'); audition.width=700;audition.height=680;
          audition.style.cssText='position:absolute;left:10%;top:5%;width:80%;height:90%;object-fit:contain';
          document.getElementById('stage').append(audition); GameArt.mount(audition,scene.id,scene.action||'idle');
        }
      }
      announce('shown',{run});
    } catch {announce('error',{message:'場面を表示できませんでした。「場面を再開」で読み直してください。'});}
  });
  announce('ready');
}
