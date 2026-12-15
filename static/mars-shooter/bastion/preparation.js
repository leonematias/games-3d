// Keep the numeric jobs used by existing wave and retreat checkpoints.
export function preparation(wave,team){
  switch(wave){
    case 2: return 2; // Brace the barricade against the rammers.
    case 3: return 5; // Extra ammunition for the breach after ejection.
    case 4: {
      // Decide from the survivors before Holt's scripted injury.
      const hurt=team.filter(s=>s.hp>0&&s.hp<100);
      return hurt.length>=2||hurt.some(s=>s.hp<=50)?3:1; // Medics or south turret.
    }
    case 5: return 4; // Restore both automatic guns for the relay defense.
    default: return 0;
  }
}
