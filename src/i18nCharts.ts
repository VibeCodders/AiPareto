/** Strings of the tabs and of the charts added on top of the cost chart. */
import type { Lang } from './i18n'

const it = {
  tabs: { overview: 'Panoramica', families: 'Famiglie', cost: 'Costo / qualità', local: 'Modelli locali', trends: 'Tendenze', table: 'Tabella', compare: 'Confronto' },
  openCompare: 'Apri il confronto a tutta pagina', compareEmpty: 'Nessun modello da confrontare. Sceglili dalla pagina', modelMissing: 'Modello non trovato. Scegline uno dalla pagina',
  family: 'Famiglia', allFamilies: 'Tutte le famiglie', familiesTitle: 'Panoramica per famiglia', bestScore: 'Miglior punteggio', medianPrice: 'Prezzo mediano', priceUnit: 'USD/1M, 80/20',
  intelPrice: 'Intelligenza e prezzo', allVariants: 'Intelligenza, tutte le varianti', topValueAll: 'Top per valore (punti per $)', showAll: 'Mostra tutte', showLess: 'Mostra meno',
  models: 'Modelli', openShare: 'Open weights', bestModel: 'Più intelligente', bestOpen: 'Miglior open', bestValue: 'Miglior valore',
  topIntel: 'Top per intelligenza', topValue: 'Top per valore (punti per $, punteggio ≥ 30)', topSpeed: 'Top per velocità (token/s)',
  familyBest: 'Miglior punteggio per famiglia', familyPrice: 'Prezzo mediano per famiglia (USD/1M, 80/20)',
  localTitle: 'Modelli open: intelligenza e dimensione', localHint: 'In alto a sinistra i migliori: più intelligenti con meno parametri. Etichette: nessun modello più piccolo fa meglio.',
  vram: 'Memoria disponibile', quant: 'Quantizzazione', noLimit: 'Nessun limite', vramNote: 'Stima: parametri × byte per peso × 1,2. "Open" segue il flag dei dati, che per alcuni fornitori è dedotto.',
  params: 'Parametri', needs: 'Memoria stimata', intel: 'Intelligenza', price: 'Prezzo (USD/1M, 80/20)', context: 'Contesto (token)', speed: 'Velocità (token/s)', date: 'Data di uscita',
  timeline: 'Intelligenza per data di uscita', open: 'Open weights', closed: 'Proprietari',
  contextPrice: 'Contesto e prezzo', speedIntel: 'Velocità e intelligenza', noData: 'Nessun dato', measured: 'Solo valori misurati, senza stime.',
}

const en: typeof it = {
  tabs: { overview: 'Overview', families: 'Families', cost: 'Cost / quality', local: 'Local models', trends: 'Trends', table: 'Table', compare: 'Compare' },
  openCompare: 'Open the comparison full page', compareEmpty: 'No models to compare. Pick them from the page', modelMissing: 'Model not found. Pick one from the page',
  family: 'Family', allFamilies: 'All families', familiesTitle: 'Overview by family', bestScore: 'Best score', medianPrice: 'Median price', priceUnit: 'USD/1M, 80/20',
  intelPrice: 'Intelligence vs price', allVariants: 'Intelligence, every variant', topValueAll: 'Top by value (points per $)', showAll: 'Show all', showLess: 'Show fewer',
  models: 'Models', openShare: 'Open weights', bestModel: 'Most intelligent', bestOpen: 'Best open', bestValue: 'Best value',
  topIntel: 'Top by intelligence', topValue: 'Top by value (points per $, score ≥ 30)', topSpeed: 'Top by speed (tokens/s)',
  familyBest: 'Best score per family', familyPrice: 'Median price per family (USD/1M, 80/20)',
  localTitle: 'Open models: intelligence vs size', localHint: 'Top left is best: smarter with fewer parameters. Labels: no smaller model does better.',
  vram: 'Available memory', quant: 'Quantization', noLimit: 'No limit', vramNote: 'Estimate: parameters × bytes per weight × 1.2. "Open" follows the data flag, which is inferred for some providers.',
  params: 'Parameters', needs: 'Estimated memory', intel: 'Intelligence', price: 'Price (USD/1M, 80/20)', context: 'Context (tokens)', speed: 'Speed (tokens/s)', date: 'Release date',
  timeline: 'Intelligence by release date', open: 'Open weights', closed: 'Proprietary',
  contextPrice: 'Context vs price', speedIntel: 'Speed vs intelligence', noData: 'No data', measured: 'Measured values only, no estimates.',
}

export const CHART_STRINGS: Record<Lang, typeof it> = { it, en }
export type ChartStrings = typeof it
