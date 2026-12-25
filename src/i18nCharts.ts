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
  reposTitle: 'Modelli scaricabili e varianti', reposHint: 'Da Hugging Face. ≈ è il punteggio del modello originale: le varianti non sono misurate e possono rendere diversamente. 🔒 richiede di accettare le condizioni.',
  repo: 'Repository', kind: 'Tipo', kinds: { original: 'Originale', uncensored: 'Uncensored', finetune: 'Finetune', merge: 'Merge', adapter: 'Adapter (LoRA)', quant: 'Quantizzato' }, allVariantKinds: 'Tutte le varianti',
  baseScore: 'Intelligenza base', downloads: 'Download (30 gg)', likes: 'Like', format: 'Formato', license: 'Licenza', org: 'Autore originale', minDownloads: 'Download minimi', releasedFrom: 'Pubblicato dal', any: 'Tutti',
  use: 'Uso', uses: { code: 'Codice', reasoning: 'Ragionamento', tools: 'Strumenti', roleplay: 'Roleplay', math: 'Matematica', medical: 'Medicina' },
  language: 'Lingua dichiarata', languageNames: { it: 'Italiano', en: 'Inglese', zh: 'Cinese', fr: 'Francese', de: 'Tedesco', es: 'Spagnolo', ja: 'Giapponese', ko: 'Coreano', ru: 'Russo', pt: 'Portoghese', ar: 'Arabo', hi: 'Hindi' },
  method: 'Metodo uncensored', methods: { abliterated: 'Abliterated', heretic: 'Heretic', retrained: 'Riaddestrato / altro' },
  minContext: 'Contesto minimo (GGUF)', minLikes: 'Like minimi', groupByModel: 'Raggruppa per modello', variants: 'varianti',
  tileRepos: 'Repository', tileOriginals: 'Modelli originali', tileVariants: 'Varianti', tileItalian: 'Dichiarano l’italiano', tileRecent: 'Usciti negli ultimi 30 giorni', bestPerMemory: 'Il miglior modello per la tua memoria',
  rankUncensored: 'Uncensored più scaricati', rankOriginals: 'Originali più scaricati', rankRecent: 'Novità più scaricate (30 giorni)', rankLiked: 'Più apprezzati (like)', rankVaried: 'Modelli con più varianti', rankAuthors: 'Autori con più varianti',
  searchRepos: 'Cerca modello o autore…', onlyScored: 'Solo con punteggio', onlyVision: 'Solo con visione', onlyOpen: 'Senza approvazione', showNsfw: 'Mostra NSFW', reset: 'Azzera filtri', showMore: 'Mostra altri', loading: 'Caricamento…', loadingAll: 'Per ora solo i più scaricati: carico l’elenco completo…',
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
  reposTitle: 'Downloadable models and variants', reposHint: 'From Hugging Face. ≈ is the original model\'s score: variants are not measured and may perform differently. 🔒 asks you to accept terms first.',
  repo: 'Repository', kind: 'Type', kinds: { original: 'Original', uncensored: 'Uncensored', finetune: 'Finetune', merge: 'Merge', adapter: 'Adapter (LoRA)', quant: 'Quantized' }, allVariantKinds: 'All variants',
  baseScore: 'Base intelligence', downloads: 'Downloads (30d)', likes: 'Likes', format: 'Format', license: 'License', org: 'Original author', minDownloads: 'Min downloads', releasedFrom: 'Published from', any: 'Any',
  use: 'Use', uses: { code: 'Code', reasoning: 'Reasoning', tools: 'Tools', roleplay: 'Roleplay', math: 'Math', medical: 'Medical' },
  language: 'Declared language', languageNames: { it: 'Italian', en: 'English', zh: 'Chinese', fr: 'French', de: 'German', es: 'Spanish', ja: 'Japanese', ko: 'Korean', ru: 'Russian', pt: 'Portuguese', ar: 'Arabic', hi: 'Hindi' },
  method: 'Uncensoring method', methods: { abliterated: 'Abliterated', heretic: 'Heretic', retrained: 'Retrained / other' },
  minContext: 'Min context (GGUF)', minLikes: 'Min likes', groupByModel: 'Group by model', variants: 'variants',
  tileRepos: 'Repositories', tileOriginals: 'Original models', tileVariants: 'Variants', tileItalian: 'Declaring Italian', tileRecent: 'Published in the last 30 days', bestPerMemory: 'The best model for your memory',
  rankUncensored: 'Most downloaded uncensored', rankOriginals: 'Most downloaded originals', rankRecent: 'Top new releases (30 days)', rankLiked: 'Most liked', rankVaried: 'Models with the most variants', rankAuthors: 'Authors with the most variants',
  searchRepos: 'Search model or author…', onlyScored: 'With a score only', onlyVision: 'Vision only', onlyOpen: 'No approval needed', showNsfw: 'Show NSFW', reset: 'Reset filters', showMore: 'Show more', loading: 'Loading…', loadingAll: 'Only the most downloaded for now: loading the full list…',
}

export const CHART_STRINGS: Record<Lang, typeof it> = { it, en }
export type ChartStrings = typeof it
