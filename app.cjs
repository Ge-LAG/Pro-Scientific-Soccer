// Point d'entrée pour les hébergeurs qui chargent l'application avec require() (Hostinger, Passenger…).
// Partout ailleurs : npm start.
import("./server/index.js").then(m => m.start()).catch(e => { console.error(e); process.exit(1); });
