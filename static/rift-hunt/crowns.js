// Keys live in the level so that a territory's identity doesn't depend on
// the order in which the player visits it.
export const crowns={
  stalker:{name:'The Stalker',tint:0x91ae86,height:.97,width:.82,turn:3.6,speed:5.5,
    track:[.74,1.02],pitch:1.19,mark:1,tip:'Narrow toes · Guard the flank with a bone alarm'},
  ancient:{name:'The Ancient',tint:0xfff8f1,height:1.11,width:1.09,turn:1.55,speed:5.1,
    track:[1.16,1.22],pitch:.76,mark:2,tip:'Long, heavy prints · Lure it past a concealed trap'},
  butcher:{name:'The Butcher',tint:0xff9876,height:1.025,width:1.21,turn:3.05,speed:5.72,
    track:[1.19,.96],pitch:.95,mark:3,tip:'Wide toes · Sidestep the rush or brace a spear'}
};

export function resetCrown(r,key){
  Object.assign(r,{crown:crowns[key],flank:null,side:1,hideUntil:0,rush:null,rushAt:0,
    clue:'',bloodAt:-1,avoided:[],detour:null,inspect:null,checked:null,stalking:false});
}
