export const weapons = [
  { name:'BP15', kind:'ASSAULT RIFLE', damage:36, mag:30, rate:.115, zoom:49, style:0 },
  { name:'MP7', kind:'SUBMACHINE GUN', damage:25, mag:32, rate:.075, zoom:54, style:1 },
  { name:'MP5', kind:'SUBMACHINE GUN', damage:30, mag:30, rate:.094, zoom:52, style:1 },
  { name:'CBR4', kind:'SUBMACHINE GUN', damage:23, mag:48, rate:.083, zoom:54, style:0 },
  { name:'DLQ', kind:'SNIPER RIFLE', damage:120, mag:6, rate:1.05, zoom:24, style:2 },
  { name:'Locus', kind:'SNIPER RIFLE', damage:100, mag:8, rate:.83, zoom:27, style:2 },
  { name:'Thundera', kind:'HEAVY RIFLE', damage:49, mag:20, rate:.22, zoom:44, style:2 },
  { name:'M9', kind:'SIDEARM', damage:34, mag:12, rate:.22, zoom:56, style:3 },
  { name:'Viper', kind:'SIDEARM', damage:51, mag:8, rate:.34, zoom:53, style:3 },
];
export const gloves = [{name:'Ranger Olive',color:0x606245},{name:'Night Ops',color:0x292e34},{name:'Desert Tan',color:0xa98255},{name:'Crimson',color:0x823a36}];
export const knives = ['Karambit','Tanto','Butterfly Knife'];
export const utilities = ['Frag','Smoke','Flash'] as const;
export type Loadout = { primary:number; secondary:number; knife:number; glove:number };
export const initialLoadout:Loadout = {primary:0,secondary:7,knife:0,glove:0};
export const MAX_WAVES = 3;
