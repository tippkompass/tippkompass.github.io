// Level: Punkteziele, Zeit, Strecke, Stimmung. pts = Kontrollpunkte in Metern.
export const LEVELS = [
  { id: 'hafen', name: 'Hafen', place: 'Containerterminal, Abendsonne', theme: 'harbor', time: 75, goals: [3000, 9000], combo: 4000, grip: 1, hw: 8,
    pts: [[0,-95],[60,-100],[105,-70],[95,-20],[45,5],[50,50],[100,75],[85,120],[25,125],[-40,105],[-85,110],[-115,70],[-90,20],[-105,-35],[-60,-85]] },
  { id: 'pass', name: 'Herbstwald', place: 'Waldstrasse im Nebel', theme: 'autumn', time: 85, goals: [4500, 12000], combo: 5000, grip: 1, hw: 7.5,
    pts: [[0,-140],[70,-135],[110,-95],[70,-60],[10,-65],[-15,-25],[25,5],[95,0],[130,40],[90,80],[25,65],[-20,90],[-15,140],[-75,155],[-115,110],[-85,55],[-90,0],[-125,-55],[-90,-120]] },
  { id: 'stadt', name: 'Innenstadt', place: 'Breite Allee am Abend, nach dem Regen', theme: 'city', time: 85, goals: [6000, 15000], combo: 6500, grip: 0.92, hw: 8,
    pts: [[0,-120],[80,-120],[125,-105],[130,-55],[85,-35],[35,-40],[20,0],[60,30],[120,30],[135,80],[100,120],[40,115],[10,75],[-30,70],[-50,115],[-105,120],[-130,75],[-95,35],[-60,5],[-80,-40],[-130,-60],[-125,-110],[-70,-125]] },
  { id: 'wueste', name: 'Canyon', place: 'Rote Felsen, Sonnenuntergang', theme: 'desert', time: 90, goals: [8000, 19000], combo: 8000, grip: 0.95, hw: 8,
    pts: [[0,-160],[85,-150],[140,-105],[120,-45],[60,-40],[35,5],[80,45],[145,55],[150,115],[95,150],[35,120],[-15,75],[-65,95],[-70,150],[-130,155],[-160,100],[-120,45],[-65,15],[-60,-35],[-115,-65],[-130,-125],[-70,-160]] },
  { id: 'winter', name: 'Eisring', place: 'Verschneiter Wald, kaum Grip', theme: 'snow', time: 90, goals: [9000, 22000], combo: 9000, grip: 0.68, hw: 9,
    pts: [[0,-130],[75,-130],[125,-85],[100,-30],[45,-10],[55,45],[110,75],[95,130],[30,140],[-20,95],[-75,120],[-130,90],[-120,30],[-65,0],[-75,-50],[-125,-85],[-80,-130]] },
  { id: 'finale', name: 'Finale', place: 'Stadion unter Flutlicht', theme: 'stadium', time: 100, goals: [12000, 30000], combo: 12000, grip: 1, hw: 8.5,
    pts: [[0,-125],[75,-130],[130,-100],[125,-45],[75,-25],[25,-50],[-15,-30],[-10,20],[40,35],[95,20],[140,55],[120,110],[60,125],[25,85],[-25,75],[-45,125],[-105,130],[-140,85],[-100,45],[-60,15],[-70,-30],[-125,-45],[-130,-105],[-70,-125]] },
];
export const FREE = { id: 'frei', name: 'Freie Fahrt', place: 'Flugplatz ohne Limit', theme: 'airfield', free: true, grip: 1, size: 230 };
