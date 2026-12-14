'use strict';
// Preserva i collegamenti alle sezioni del vecchio sito. Le destinazioni sono tutte interne e costanti.
const sections = new Map([
  ['#attivita-paghe','servizi.html#aree'],
  ['#consulenza','servizi.html#consulenza'],
  ['#primo-incontro','lo-studio.html#metodo'],
  ['#domande','servizi.html#domande']
]);
const section = sections.get(location.hash);
if (section) location.replace(section);
