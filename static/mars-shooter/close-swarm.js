// Render the nearest bugs with animated rigs. The swarm actors still
// own navigation, damage and hit volumes, including when a rig changes hands.
export function createCloseSwarm(scene,actors,limits={small:2,medium:2}){
  const pools=new Map();
  for(const type of ['small','medium']){
    const slots=[];
    for(let i=0;i<limits[type];i++){
      const rig=actors.spawnEnemy(type,i);
      rig.root.name='CloseSwarm_'+rig.preset;
      rig.root.visible=false;
      scene.add(rig.root);
      slots.push({rig,enemy:null});
    }
    pools.set(type,slots);
  }
  return function update(enemies,player,time,dt){
    for(const [type,slots] of pools){
      const candidates=[];
      for(const enemy of enemies){
        if(enemy.type!==type||enemy.hp<=0||!enemy.active||!enemy.instanced)continue;
        const distance=enemy.root.position.distanceToSquared(player);
        // Give an existing assignment a small margin at the visibility boundary.
        if(distance<(enemy.detailed?16:14)**2)candidates.push({
          enemy,distance:distance*(enemy.detailed?.82:1),near:distance<(enemy.detailed?10:8)**2
        });
      }
      candidates.sort((a,b)=>a.distance-b.distance);
      // Reserve extra infantry slots for bugs immediately around the player.
      const selected=candidates.filter((c,i)=>i<2||c.near).slice(0,slots.length).map(c=>c.enemy);
      for(const slot of slots){
        if(slot.enemy&&!selected.includes(slot.enemy)){
          slot.enemy.detailed=false;slot.enemy=null;slot.rig.root.visible=false;
        }
      }
      for(const enemy of selected){
        const slot=slots.find(item=>item.enemy===enemy)||slots.find(item=>!item.enemy);
        const {rig}=slot;
        const walking=enemy!==slot.enemy||rig.root.position.distanceToSquared(enemy.root.position)>.000001;
        slot.enemy=enemy;enemy.detailed=true;
        rig.root.position.copy(enemy.root.position);
        rig.root.quaternion.copy(enemy.root.quaternion);
        rig.root.scale.setScalar(enemy.span/rig.span);
        rig.root.visible=true;
        const action=enemy.strikeUntil>time?'attack':walking?'run':'idle';
        rig.root.userData.action=action;
        rig.play(action,action==='attack');
        rig.mixer.update(dt);
        if(enemy.lostLegs||slot.damaged){
          rig.setDamage(enemy.lostLegs||0);slot.damaged=!!enemy.lostLegs;
        }
      }
    }
  };
}
