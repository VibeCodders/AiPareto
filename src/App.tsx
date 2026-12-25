import { useEffect, useMemo, useRef, useState } from 'react'
import modelsData from './data/models.json'
import estimatePatchData from 'virtual:estimates'
import { applyEstimates } from './estimatePatch'
import metaData from './data/meta.json'
import subscriptionsData from './data/subscriptions.json'
import type { CostView, EfficiencyWeights, MetricKey, Model, Point, SubscriptionPlan, ValueScoreBase } from './types'
import { blendedCostOf, computeFrontier, computeMetric, costUnitLabel, dominates, formatAxisTick, formatMetric, formatTokens, costOf, frontierDeltaOf, frontierUpgradeOf, priceRatiosOf, type FrontierUpgrade } from './pareto'
import { defaultMinScore, isLowerBetter } from './urlState'
import { passesThreshold, thresholdStep } from './threshold'
import { STRINGS, type Lang } from './i18n'
import { DEFAULT_BUDGET, DEFAULT_TABLE_SORT, DEFAULT_TOP_VALUE_SORT, parseUrl, toSearch, type TopValueSort, type UrlState } from './urlState'
import { deletePreset, getPreset, listPresets, savePreset, type Preset } from './presets'
import { exportModelsCsv } from './csv'
import { downloadChartPng } from './chartExport'
import { useTransientFlag } from './useTransientFlag'
import { isCostEstimated, isEstimated, type EstimatedModel } from './estimation'
import { colorFor } from './modelMeta'
import ParetoChart, { type SizeBy } from './components/ParetoChart'
import ModelTable from './components/ModelTable'
import ComparePanel from './components/ComparePanel'
import TopValuePanel from './components/TopValuePanel'
import TrendChart from './components/TrendChart'
import ModelCard from './components/ModelCard'
import NumberField from './components/NumberField'
import OverviewTab from './components/charts/OverviewTab'
import FamiliesTab from './components/charts/FamiliesTab'
import LocalModelsTab from './components/charts/LocalModelsTab'
import TrendsTab from './components/charts/TrendsTab'
import { CHART_STRINGS } from './i18nCharts'
import { TABS, pageHref, type Page } from './pages'
import { LOCAL_PARAM } from './localData'
import { effortVariants } from './chartData'
import { planModel } from './planModel'
import { AXIS_METRICS, COST_VIEWS, METRICS, VALUE_SCORE_BASES, costViewLabelOf, metricLabelOf, xNameLabelOf } from './metricDefs'

const BASE_MODELS = modelsData as unknown as Model[]
const SUBSCRIPTIONS = subscriptionsData as SubscriptionPlan[]
const META = metaData as { fetchedAt: string }

// Rows the lists show: a variant named by two sources appears once. Decided on measured
// values, so that an estimate never picks the row.
const LISTED = new Set(effortVariants(BASE_MODELS).map((m) => m.slug))

const ALL_FAMILIES = [...new Set([...BASE_MODELS.map((m) => m.family), ...SUBSCRIPTIONS.map((s) => s.provider)])].sort()

function computeMetricMax(models: Model[], costView: CostView, taskInput: number, taskOutput: number, valueScoreBase: ValueScoreBase = 'intelligenceIndex'): Record<MetricKey, number> {
  const base = Object.fromEntries(
    METRICS.map(({ key }) => {
      const vals = models.map((m) => computeMetric(m, key, costView, taskInput, taskOutput, valueScoreBase)).filter((v): v is number => v != null)
      return [key, vals.length ? Math.ceil(Math.max(...vals)) : 1]
    }),
  ) as Record<MetricKey, number>
  // Efficiency Score is a weighted average of components each normalized to <=100, so it is always bounded by 100.
  base.efficiencyScore = 100
  return base
}

// Only used to clamp minScore while parsing the initial URL, before costView is known from state.
const STATIC_METRIC_MAX = computeMetricMax(BASE_MODELS, 'blended', 3000, 1000)
const INITIAL = parseUrl(window.location.search, ALL_FAMILIES, STATIC_METRIC_MAX)

// Preferences persist across sessions; an explicit URL parameter always wins over the saved value.
const LS_LANG = 'ai-pareto-lang'
const LS_THEME = 'ai-pareto-theme'
const urlParams = new URLSearchParams(window.location.search)
const urlHasLang = urlParams.get('lang') != null
const urlHasTheme = urlParams.get('theme') != null

// Going Back to a page restores its old URL: the compare list built since then lives here.
const SS_COMPARE = 'ai-pareto-compare'
const isBackNavigation = () => (performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward'
const storedCompare = (): string[] | null => sessionStorage.getItem(SS_COMPARE)?.split(',').filter(Boolean) ?? null

export default function App({ page }: { page: Page }) {
  const [lang, setLang] = useState<Lang>(() => (urlHasLang ? INITIAL.lang : (localStorage.getItem(LS_LANG) === 'en' ? 'en' : 'it')))
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (urlHasTheme ? INITIAL.theme : (localStorage.getItem(LS_THEME) === 'light' ? 'light' : 'dark')))
  const [metric, setMetric] = useState<MetricKey>(INITIAL.metric)
  const [costView, setCostView] = useState<CostView>(INITIAL.costView)
  const [taskInput, setTaskInput] = useState(INITIAL.taskInput)
  const [taskOutput, setTaskOutput] = useState(INITIAL.taskOutput)
  const [logScale, setLogScale] = useState(INITIAL.logScale)
  const [families, setFamilies] = useState<Set<string>>(() => new Set(INITIAL.families ?? ALL_FAMILIES))
  const [query, setQuery] = useState(INITIAL.query)
  const [minScore, setMinScore] = useState(INITIAL.minScore)
  const [includeEfforts, setIncludeEfforts] = useState(INITIAL.includeEfforts)
  const [maxEffortOnly, setMaxEffortOnly] = useState(INITIAL.maxEffortOnly)
  // Only the model page has a selected model; elsewhere clicking one navigates there.
  const selectedId = page === 'model' ? INITIAL.selectedId : null
  const [presets, setPresets] = useState<Preset[]>(() => listPresets())
  const [presetId, setPresetId] = useState<string | null>(() => (INITIAL.presetId && getPreset(INITIAL.presetId) ? INITIAL.presetId : null))
  const [savingPreset, setSavingPreset] = useState(false)
  const [presetName, setPresetName] = useState('')
  const [copied, triggerCopied] = useTransientFlag()
  const [reasoningOnly, setReasoningOnly] = useState(INITIAL.reasoningOnly)
  const [openWeightsOnly, setOpenWeightsOnly] = useState(INITIAL.openWeightsOnly)
  const [minPrice, setMinPrice] = useState(INITIAL.minPrice)
  const [maxPrice, setMaxPrice] = useState(INITIAL.maxPrice)
  const [compareIds, setCompareIds] = useState<string[]>(() => (isBackNavigation() ? storedCompare() : null) ?? INITIAL.compareIds)
  const [minContext, setMinContext] = useState(INITIAL.minContext)
  const [releasedFrom, setReleasedFrom] = useState(INITIAL.releasedFrom)
  const [showSubscriptions, setShowSubscriptions] = useState(INITIAL.showSubscriptions)
  const [usageFactor, setUsageFactor] = useState(INITIAL.usageFactor)
  const [subscriptionOnly, setSubscriptionOnly] = useState(INITIAL.subscriptionOnly)
  const [valueScoreBase, setValueScoreBase] = useState<ValueScoreBase>(INITIAL.valueScoreBase)
  const [efficiencyWeights, setEfficiencyWeights] = useState<EfficiencyWeights>(INITIAL.efficiencyWeights)
  const [showTrend, setShowTrend] = useState(INITIAL.showTrend)
  const [paretoOnly, setParetoOnly] = useState(INITIAL.paretoOnly)
  const [maxMonthlyCost, setMaxMonthlyCost] = useState(INITIAL.maxMonthlyCost)
  const [sizeBy, setSizeBy] = useState<SizeBy>(INITIAL.sizeBy)
  const [showLabels, setShowLabels] = useState(INITIAL.showLabels)
  const [estimateMissing, setEstimateMissing] = useState(INITIAL.estimateMissing)
  const [xMetric, setXMetric] = useState<MetricKey | null>(INITIAL.xMetric)
  const [budget, setBudget] = useState<number>(INITIAL.budget)
  const [topValueSort, setTopValueSort] = useState<TopValueSort>(INITIAL.topValueSort)
  const [tableSort, setTableSort] = useState<string>(INITIAL.tableSort)
  const [tableDesc, setTableDesc] = useState<boolean>(INITIAL.tableDesc)
  const [visibleCols, setVisibleCols] = useState<string[]>(INITIAL.visibleCols)
  // Reset to the metric-appropriate sort when the metric changes (not on first render, so a
  // shared URL like ?ts=blended keeps its own sort)
  const prevMetricRef = useRef(metric)
  useEffect(() => {
    const prev = prevMetricRef.current
    prevMetricRef.current = metric
    if (prev === metric) return
    setTableSort(DEFAULT_TABLE_SORT)
    setTableDesc(!isLowerBetter(metric))
  }, [metric])

  const chartSvgRef = useRef<SVGSVGElement | null>(null)
  const [svgReady, setSvgReady] = useState(false)
  const [pngSaved, triggerPngSaved] = useTransientFlag()

  const t = STRINGS[lang]
  const chartStrings = CHART_STRINGS[lang]
  const [tabFamily, setTabFamily] = useState(() => (page === 'families' ? urlParams.get('family') ?? '' : ''))

  // Back/forward can also revive the whole page from memory, without reloading it.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      const stored = storedCompare()
      if (e.persisted && stored) setCompareIds(stored)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  // Fills missing benchmark/spec values (flagged as estimates) when the user opts in.
  const DISPLAY_BASE: Model[] = useMemo(() => (estimateMissing ? applyEstimates(BASE_MODELS, estimatePatchData) : BASE_MODELS), [estimateMissing])

  // Synthesize combined Model items with subscriptions calculated dynamically based on usageFactor
  const ALL_ITEMS = useMemo(() => {
    const subModels: Model[] = SUBSCRIPTIONS.flatMap((sub): EstimatedModel[] => {
      const baseModel = planModel(DISPLAY_BASE, sub)
      if (!baseModel) return []
      const actualTokensMonthly = sub.estimatedTokensMonthly * usageFactor
      const effectiveCostPerM = (sub.priceMonthly / actualTokensMonthly) * 1e6
      // What paying per-token for the underlying model would cost at the same estimated usage, for comparison.
      const paygoBlended = blendedCostOf(baseModel)
      const paygoEquivalentMonthly = paygoBlended != null ? (paygoBlended * actualTokensMonthly) / 1e6 : null

      const subEstimatedMetrics = new Set<string>(
        (baseModel as Partial<EstimatedModel>).estimatedMetrics ? Array.from((baseModel as Partial<EstimatedModel>).estimatedMetrics!) : [],
      )

      // Subscriptions have flat effective token cost for input; derive output/cache
      // proportional to the base model's pricing shape (or standard multipliers).
      const { output: ratioOutput, cacheRead: ratioCacheRead, cacheWrite: ratioCacheWrite } = priceRatiosOf(baseModel)

      const subOutputPerM = Number((effectiveCostPerM * ratioOutput).toFixed(4))
      const subCacheReadPerM = Number((effectiveCostPerM * ratioCacheRead).toFixed(4))
      const subCacheWritePerM = Number((effectiveCostPerM * ratioCacheWrite).toFixed(4))

      subEstimatedMetrics.add('outputPerM')
      subEstimatedMetrics.add('cacheReadPerM')
      subEstimatedMetrics.add('cacheWritePerM')
      subEstimatedMetrics.add('inputPerM')

      return [{
        ...baseModel,
        id: `sub:${sub.id}`,
        name: sub.name,
        slug: `sub:${sub.id}`,
        aaName: `${sub.name} [${sub.priceMonthly}$/mo ~${(actualTokensMonthly / 1e6).toFixed(1)}M tok]`,
        family: sub.provider,
        isSubscription: true,
        subscription: {
          ...sub,
          estimatedTokensMonthly: actualTokensMonthly,
        },
        effectiveCostPerM,
        paygoEquivalentMonthly,
        inputPerM: effectiveCostPerM,
        outputPerM: subOutputPerM,
        cacheReadPerM: subCacheReadPerM,
        cacheWritePerM: subCacheWritePerM,
        estimatedMetrics: subEstimatedMetrics,
      }]
    })
    return [...DISPLAY_BASE, ...subModels]
  }, [usageFactor, DISPLAY_BASE])


  const listedItems = useMemo(() => ALL_ITEMS.filter((m) => m.isSubscription || LISTED.has(m.slug)), [ALL_ITEMS])

  // Reactive to costView/taskInput/taskOutput/valueScoreBase since valueScore's scale depends on the chosen cost basis and benchmark.
  const METRIC_MAX = useMemo(() => computeMetricMax(ALL_ITEMS, costView, taskInput, taskOutput, valueScoreBase), [ALL_ITEMS, costView, taskInput, taskOutput, valueScoreBase])

  const efficiencyOpts = useMemo(
    () => ({ weights: efficiencyWeights, norm: { value: METRIC_MAX.valueScore, speed: METRIC_MAX.speedAdjustedScore, context: METRIC_MAX.contextValue } }),
    [efficiencyWeights, METRIC_MAX],
  )

  useEffect(() => {
    setMinScore((prev) => Math.min(prev, METRIC_MAX[metric]))
  }, [METRIC_MAX, metric])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.lang = lang
  }, [theme, lang])

  // Mirror the current filter state into the URL so views are shareable.
  const currentState: UrlState = {
    lang,
    theme,
    metric,
    costView,
    taskInput,
    taskOutput,
    logScale,
    includeEfforts,
    maxEffortOnly,
    minScore,
    query,
    families: [...families],
    selectedId,
    presetId: null,
    reasoningOnly,
    openWeightsOnly,
    minPrice,
    maxPrice,
    compareIds,
    minContext,
    releasedFrom,
    showSubscriptions,
    usageFactor,
    subscriptionOnly,
    valueScoreBase,
    efficiencyWeights,
    showTrend,
    paretoOnly,
    maxMonthlyCost,
    sizeBy,
    showLabels,
    estimateMissing,
    xMetric,
    budget,
    topValueSort,
    tableSort,
    tableDesc,
    visibleCols: [...visibleCols],
  }

  useEffect(() => {
    localStorage.setItem(LS_LANG, lang)
    localStorage.setItem(LS_THEME, theme)
    const url = new URL(window.location.href)
    const params = new URLSearchParams(toSearch(currentState, ALL_FAMILIES, METRIC_MAX, presetId))
    if (tabFamily) params.set('family', tabFamily)
    // The local page keeps its own filters in the URL: leave them there.
    for (const [key, value] of url.searchParams) if (key.startsWith(LOCAL_PARAM)) params.set(key, value)
    url.search = params.toString()
    sessionStorage.setItem(SS_COMPARE, compareIds.join(','))
    window.history.replaceState(null, '', url.toString())
  }, [lang, theme, metric, costView, taskInput, taskOutput, logScale, includeEfforts, maxEffortOnly, minScore, query, families, selectedId, presetId, reasoningOnly, openWeightsOnly, minPrice, maxPrice, compareIds, minContext, releasedFrom, showSubscriptions, usageFactor, subscriptionOnly, valueScoreBase, efficiencyWeights, showTrend, paretoOnly, maxMonthlyCost, sizeBy, showLabels, estimateMissing, xMetric, budget, topValueSort, tableSort, tableDesc, visibleCols, tabFamily])

  // Links between pages carry the filters along, so every view stays shareable.
  const hrefTo = (to: Page, sel: string | null = null) => pageHref(to, toSearch({ ...currentState, selectedId: sel }, ALL_FAMILIES, METRIC_MAX, presetId))
  const openModel = (slug: string) => window.location.assign(hrefTo('model', slug))

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const toggleFamily = (f: string) => {
    setFamilies((prev) => {
      const next = new Set(prev)
      if (next.has(f)) next.delete(f)
      else next.add(f)
      return next
    })
  }

  const selectMetric = (key: MetricKey) => {
    // A threshold has no meaning on another metric's scale: start again from "show everything".
    if (key !== metric) setMinScore(defaultMinScore(key, METRIC_MAX[key]))
    setMetric(key)
  }

  const applyState = (s: UrlState) => {
    setLang(s.lang)
    setTheme(s.theme)
    setMetric(s.metric)
    setCostView(s.costView)
    setTaskInput(s.taskInput)
    setTaskOutput(s.taskOutput)
    setLogScale(s.logScale)
    setIncludeEfforts(s.includeEfforts)
    setMaxEffortOnly(s.maxEffortOnly)
    setMinScore(s.minScore)
    setQuery(s.query)
    setFamilies(new Set(s.families?.filter((f) => ALL_FAMILIES.includes(f)) ?? ALL_FAMILIES))
    setReasoningOnly(s.reasoningOnly)
    setOpenWeightsOnly(s.openWeightsOnly)
    setMinPrice(s.minPrice)
    setMaxPrice(s.maxPrice)
    setCompareIds(s.compareIds.filter((id) => ALL_ITEMS.some((m) => m.slug === id)))
    setMinContext(s.minContext)
    setReleasedFrom(s.releasedFrom)
    setShowSubscriptions(s.showSubscriptions)
    setUsageFactor(s.usageFactor)
    setSubscriptionOnly(s.subscriptionOnly)
    setValueScoreBase(s.valueScoreBase)
    setEfficiencyWeights(s.efficiencyWeights)
    setShowTrend(s.showTrend)
    setParetoOnly(s.paretoOnly)
    setMaxMonthlyCost(s.maxMonthlyCost)
    setSizeBy(s.sizeBy)
    setShowLabels(s.showLabels)
    setEstimateMissing(s.estimateMissing)
    setXMetric(s.xMetric)
    // Presets saved before these fields existed won't carry them -> fall back to the defaults.
    setBudget(typeof s.budget === 'number' ? s.budget : DEFAULT_BUDGET)
    setTopValueSort(s.topValueSort ?? DEFAULT_TOP_VALUE_SORT)
    setTableSort(s.tableSort ?? DEFAULT_TABLE_SORT)
    setTableDesc(typeof s.tableDesc === 'boolean' ? s.tableDesc : true)
    setVisibleCols(Array.isArray(s.visibleCols) ? s.visibleCols : [])
  }

  const handleSavePreset = () => {
    const name = presetName.trim()
    if (!name) return
    const preset = savePreset(name, currentState)
    setPresets(listPresets())
    setPresetId(preset.id)
    setSavingPreset(false)
    setPresetName('')
  }

  const handleSelectPreset = (id: string) => {
    const preset = getPreset(id)
    if (!preset) return
    applyState(preset.state)
    setPresetId(preset.id)
  }

  const handleCopyLink = async () => {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    triggerCopied()
  }

  const resetFilters = () => {
    setMetric('intelligenceIndex')
    setCostView('input')
    setTaskInput(3000)
    setTaskOutput(1000)
    setLogScale(true)
    setIncludeEfforts(true)
    setMaxEffortOnly(false)
    setMinScore(0)
    setQuery('')
    setFamilies(new Set(ALL_FAMILIES))
    setReasoningOnly(false)
    setOpenWeightsOnly(false)
    setMinPrice(0)
    setMaxPrice(1000)
    setCompareIds([])
    setMinContext(0)
    setReleasedFrom('')
    setShowSubscriptions(true)
    setUsageFactor(1)
    setSubscriptionOnly(false)
    setValueScoreBase('intelligenceIndex')
    setEfficiencyWeights({ value: 1, speed: 1, context: 1 })
    setShowTrend(false)
    setParetoOnly(false)
    setMaxMonthlyCost(0)
    setSizeBy('none')
    setShowLabels(true)
    setEstimateMissing(true)
    setXMetric(null)
    setBudget(DEFAULT_BUDGET)
    setTopValueSort(DEFAULT_TOP_VALUE_SORT)
    setTableSort(DEFAULT_TABLE_SORT)
    setTableDesc(true)
    setVisibleCols([])
    setPresetId(null)
  }

  const points: Point[] = useMemo(() => {
    const q = query.trim().toLowerCase()
    const lower = isLowerBetter(metric)
    return listedItems.filter((m) => {
      if (m.isSubscription) {
        if (!showSubscriptions) return false
        if (maxMonthlyCost > 0 && (m.subscription?.priceMonthly ?? 0) > maxMonthlyCost) return false
      } else {
        if (subscriptionOnly) return false
      }
      if (!families.has(m.family)) return false
      if (reasoningOnly && !m.isReasoning) return false
      if (openWeightsOnly && !m.openWeights) return false
      const score = computeMetric(m, metric, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts)
      if (score == null) return false
      if (!passesThreshold(score, minScore, lower)) return false
      if (maxEffortOnly && m.effort != null && m.effort !== 'max') return false
      if (!includeEfforts && m.effort != null) return false
      if (q && !`${m.aaName} ${m.name} ${m.id}`.toLowerCase().includes(q)) return false
      const price = costOf(m, costView, taskInput, taskOutput)
      if (price == null || price <= 0) return false
      if (price < minPrice || price > maxPrice) return false
      if (minContext > 0 && (m.contextTokens == null || m.contextTokens < minContext)) return false
      if (releasedFrom && (m.released == null || m.released < releasedFrom)) return false
      return true
    })
      .map((m): Point | null => {
        // X is either the selected cost view or an arbitrary metric.
        const x = xMetric != null ? computeMetric(m, xMetric, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts) : costOf(m, costView, taskInput, taskOutput)!
        if (x == null || x <= 0 || !Number.isFinite(x)) return null
        const isXEst = xMetric != null ? isEstimated(m, xMetric, valueScoreBase) : isCostEstimated(m, costView)
        const isScoreEst = isEstimated(m, metric, valueScoreBase)
        return {
          model: m,
          x,
          score: computeMetric(m, metric, costView, taskInput, taskOutput, valueScoreBase, efficiencyOpts)!,
          scoreEstimated: isScoreEst,
          xEstimated: isXEst,
        }
      })
      .filter((p): p is Point => p != null)
      .sort((a, b) => a.x - b.x)
  }, [listedItems, showSubscriptions, subscriptionOnly, maxMonthlyCost, families, metric, minScore, maxEffortOnly, includeEfforts, query, costView, taskInput, taskOutput, reasoningOnly, openWeightsOnly, minPrice, maxPrice, minContext, releasedFrom, valueScoreBase, efficiencyOpts, xMetric])

  // On the X axis "better" means cheaper for cost views, but for a metric it depends on the metric.
  const xLowerIsBetter = useMemo(() => (xMetric == null ? true : isLowerBetter(xMetric)), [xMetric])
  const frontier = useMemo(() => computeFrontier(points, isLowerBetter(metric), xLowerIsBetter), [points, metric, xLowerIsBetter])
  const frontierSlugs = useMemo(() => new Set(frontier.map((p) => p.model.slug)), [frontier])
  const frontierDeltas = useMemo(() => {
    const lower = isLowerBetter(metric)
    return new Map(points.map((p) => [p.model.slug, frontierDeltaOf(p, frontier, lower, xLowerIsBetter)]))
  }, [points, frontier, metric, xLowerIsBetter])

  // How many other filtered models each point Pareto-dominates on the current two axes.
  const dominatedCounts = useMemo(() => {
    const map = new Map<string, number>()
    const lower = isLowerBetter(metric)
    for (const p of points) {
      let n = 0
      for (const q of points) {
        if (p.model.slug === q.model.slug) continue
        if (dominates(p, q, lower, xLowerIsBetter)) n++
      }
      map.set(p.model.slug, n)
    }
    return map
  }, [points, metric, xLowerIsBetter])

  const selected = useMemo(() => (selectedId ? ALL_ITEMS.find((m) => m.slug === selectedId) ?? null : null), [selectedId, ALL_ITEMS])

  // For a model behind the frontier, the cheapest frontier model with a strictly better score
  // (and how much score that step buys per % of extra cost).
  // The actual Model objects currently in the compare set (used by the model-card hint).
  const comparedModels = useMemo(
    () => compareIds.map((id) => ALL_ITEMS.find((m) => m.slug === id)).filter((m): m is Model => m != null),
    [compareIds, ALL_ITEMS],
  )

  const frontierUpgrade = useMemo(() => {
    if (!selected || frontierSlugs.has(selected.slug)) return null
    const p = points.find((q) => q.model.slug === selected.slug)
    return p ? frontierUpgradeOf(p, frontier, isLowerBetter(metric)) : null
  }, [selected, frontierSlugs, points, frontier, metric])

  // Same upgrade cost, resolved per row so the table can sort/display it too.
  const frontierUpgradeBySlug = useMemo(() => {
    const map = new Map<string, FrontierUpgrade | null>()
    for (const p of points) {
      map.set(p.model.slug, frontierSlugs.has(p.model.slug) ? null : frontierUpgradeOf(p, frontier, isLowerBetter(metric)))
    }
    return map
  }, [points, frontier, frontierSlugs, metric])

  // Frontier math above always runs against the full filtered set, regardless of paretoOnly —
  // this only narrows what's actually displayed in the chart/table/CSV afterwards.
  const displayedPoints = useMemo(() => (paretoOnly ? points.filter((p) => frontierSlugs.has(p.model.slug)) : points), [points, paretoOnly, frontierSlugs])

  const visibleModels = useMemo(() => displayedPoints.map((p) => p.model), [displayedPoints])

  useEffect(() => {
    const name = page === 'overview' ? null : page === 'model' ? selected?.aaName : chartStrings.tabs[page]
    document.title = name ? `${name} — AI Pareto` : t.title
  }, [page, selected, chartStrings, t])

  const buildFilterSummary = (): string => {
    const parts: string[] = [`metric=${metric}`, `cost=${costView}`]
    if (xMetric) parts.push(`xmetric=${xMetric}`)
    if (families.size !== ALL_FAMILIES.length) parts.push(`families=${[...families].join(',')}`)
    if (showSubscriptions) parts.push(`subscriptions=on (usage=${usageFactor * 100}%)`)
    if (subscriptionOnly) parts.push('subscriptionOnly')
    if (maxMonthlyCost > 0) parts.push(`maxMonthlyCost=$${maxMonthlyCost}`)
    if (paretoOnly) parts.push('paretoOnly')
    if (estimateMissing) parts.push('estimates=on')
    if (reasoningOnly) parts.push('reasoningOnly')
    if (openWeightsOnly) parts.push('openWeightsOnly')
    if (minPrice > 0) parts.push(`minPrice=${minPrice}`)
    if (maxPrice < 1000) parts.push(`maxPrice=${maxPrice}`)
    if (minContext > 0) parts.push(`minContext=${minContext}`)
    if (releasedFrom) parts.push(`releasedFrom=${releasedFrom}`)
    if (query.trim()) parts.push(`query=${query.trim()}`)
    if (minScore !== defaultMinScore(metric, METRIC_MAX[metric])) parts.push(`minScore=${minScore}`)
    if (maxEffortOnly) parts.push('maxEffortOnly')
    if (!includeEfforts) parts.push('noEfforts')
    return parts.join('; ')
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>{t.title}</h1>
          <p className="subtitle">{t.subtitle}</p>
        </div>
        <div className="header-toggles">
          <div className="seg" role="group" aria-label={t.language}>
            <button className={lang === 'it' ? 'on' : ''} onClick={() => setLang('it')}>IT</button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
          </div>
          <div className="seg" role="group" aria-label={t.theme}>
            <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}>🌙</button>
            <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}>☀️</button>
          </div>
        </div>
      </header>


      <nav className="tabs" aria-label={t.title}>
        {TABS.map((key) => (
          <a key={key} href={hrefTo(key)} className={page === key ? 'on' : ''} aria-current={page === key ? 'page' : undefined}>
            {chartStrings.tabs[key]}
          </a>
        ))}
      </nav>

      {page === 'overview' && <OverviewTab models={BASE_MODELS} s={chartStrings} lang={lang} fetchedAt={META.fetchedAt} onSelect={openModel} />}
      {page === 'families' && <FamiliesTab models={BASE_MODELS} s={chartStrings} lang={lang} family={tabFamily} onFamily={setTabFamily} onSelect={openModel} />}
      {page === 'local' && <LocalModelsTab models={BASE_MODELS} s={chartStrings} onSelect={openModel} />}
      {page === 'trends' && <TrendsTab models={BASE_MODELS} s={chartStrings} lang={lang} onSelect={openModel} />}

      {(page === 'cost' || page === 'table') && (
      <section className="controls">
        <div className="control-row">
          <div className="control-group">
            <span className="control-label">{t.metric}</span>
            <div className="badges" role="group">
              {METRICS.map((m) => (
                <button key={m.key} className={`badge ${metric === m.key ? 'on' : ''}`} onClick={() => selectMetric(m.key)}>
                  {t[m.labelKey]}
                </button>
              ))}
            </div>
            {metric === 'valueScore' && (
              <div className="task-inputs">
                <span className="control-label">{t.valueScoreBase}</span>
                <select className="usage-select" value={valueScoreBase} onChange={(e) => setValueScoreBase(e.target.value as ValueScoreBase)}>
                  {VALUE_SCORE_BASES.map((b) => (
                    <option key={b.key} value={b.key}>{t[b.labelKey]}</option>
                  ))}
                </select>
              </div>
            )}
            {metric === 'efficiencyScore' && (
              <div className="task-inputs">
                <span className="control-label">{t.efficiencyWeights}</span>
                <label>
                  {t.weightValue} <b>{efficiencyWeights.value.toFixed(2)}</b>
                  <input type="range" min={0} max={2} step={0.25} value={efficiencyWeights.value} onChange={(e) => setEfficiencyWeights((w) => ({ ...w, value: Number(e.target.value) }))} />
                </label>
                <label>
                  {t.weightSpeed} <b>{efficiencyWeights.speed.toFixed(2)}</b>
                  <input type="range" min={0} max={2} step={0.25} value={efficiencyWeights.speed} onChange={(e) => setEfficiencyWeights((w) => ({ ...w, speed: Number(e.target.value) }))} />
                </label>
                <label>
                  {t.weightContext} <b>{efficiencyWeights.context.toFixed(2)}</b>
                  <input type="range" min={0} max={2} step={0.25} value={efficiencyWeights.context} onChange={(e) => setEfficiencyWeights((w) => ({ ...w, context: Number(e.target.value) }))} />
                </label>
              </div>
            )}
          </div>
          <div className="control-group">
            <span className="control-label">{t.xAxis}</span>
            <select
              className="usage-select"
              value={xMetric ? `metric:${xMetric}` : `cost:${costView}`}
              onChange={(e) => {
                const v = e.target.value
                if (v.startsWith('cost:')) {
                  const view = v.slice(5) as CostView
                  setXMetric(null)
                  if (metric === 'valueScore') setMinScore(0)
                  setCostView(view)
                } else {
                  setXMetric(v.slice(7) as MetricKey)
                }
              }}
            >
              <optgroup label={t.xAxisCost}>
                {COST_VIEWS.map((v) => (
                  <option key={v.key} value={`cost:${v.key}`}>{t[v.labelKey]}</option>
                ))}
              </optgroup>
              <optgroup label={t.xAxisMetrics}>
                {AXIS_METRICS.map((m) => (
                  <option key={m.key} value={`metric:${m.key}`}>{t[m.labelKey]}</option>
                ))}
              </optgroup>
            </select>
            {xMetric != null && (
              <span className="legend-muted" style={{ fontSize: 11 }}>
                {t.cost}: {costViewLabelOf(t, costView)}
              </span>
            )}
            {costView === 'task' && (
              <div className="task-inputs">
                <label>
                  {t.taskIn}
                  <NumberField min={1} max={1000000} step={100} value={taskInput} onChange={setTaskInput} />
                </label>
                <label>
                  {t.taskOut}
                  <NumberField min={1} max={1000000} step={100} value={taskOutput} onChange={setTaskOutput} />
                </label>
              </div>
            )}
          </div>
        </div>

        <div className="control-row wrap">
          <label className="check" title={xMetric ? t.logScaleOnlyCost : undefined}>
            <input type="checkbox" checked={logScale} disabled={xMetric != null} onChange={(e) => setLogScale(e.target.checked)} />
            {t.logScale}
          </label>
          <label className="check">
            <input type="checkbox" checked={includeEfforts} onChange={(e) => setIncludeEfforts(e.target.checked)} />
            {t.includeEfforts}
          </label>
          <label className="check">
            <input type="checkbox" checked={maxEffortOnly} onChange={(e) => setMaxEffortOnly(e.target.checked)} />
            {t.maxEffortOnly}
          </label>
          <label className="check">
            <input type="checkbox" checked={reasoningOnly} onChange={(e) => setReasoningOnly(e.target.checked)} />
            {t.reasoningOnly}
          </label>
          <label className="check">
            <input type="checkbox" checked={openWeightsOnly} onChange={(e) => setOpenWeightsOnly(e.target.checked)} />
            {t.openWeightsOnly}
          </label>
          <label className="check" title={t.estimatedHint}>
            <input type="checkbox" checked={estimateMissing} onChange={(e) => setEstimateMissing(e.target.checked)} />
            {t.estimateMissing}
          </label>
          <label className="range">
            {isLowerBetter(metric) ? t.maxLatency : t.minScore}: <b>{minScore}</b>
            <input type="range" min={0} max={Math.max(METRIC_MAX[metric], 1)} step={thresholdStep(METRIC_MAX[metric])} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} />
          </label>
          <input className="search" type="search" placeholder={t.search} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>

        <div className="control-row wrap">
          <label className="check">
            <input type="checkbox" checked={showSubscriptions} onChange={(e) => setShowSubscriptions(e.target.checked)} />
            <b>{t.showSubscriptions}</b>
          </label>
          <label className="check">
            <input type="checkbox" checked={subscriptionOnly} onChange={(e) => setSubscriptionOnly(e.target.checked)} />
            {t.subscriptionOnly}
          </label>
          <div className="control-group">
            <span className="control-label">{t.subscriptionUsage}</span>
            <select
              className="usage-select"
              value={usageFactor}
              onChange={(e) => setUsageFactor(Number(e.target.value))}
            >
              <option value={1.0}>{t.usageFull}</option>
              <option value={0.5}>{t.usageHeavy}</option>
              <option value={0.25}>{t.usageLight}</option>
            </select>
          </div>
          <label className="task-inputs">
            {t.maxMonthlyCost}
            <input
              type="number"
              min={0}
              step={5}
              value={maxMonthlyCost || ''}
              placeholder="∞"
              onChange={(e) => setMaxMonthlyCost(Math.max(0, Number(e.target.value)))}
              title={t.maxMonthlyCost}
            />
            {maxMonthlyCost > 0 && <button className="btn" onClick={() => setMaxMonthlyCost(0)}>✕</button>}
          </label>
        </div>

        <div className="control-row wrap">
          <label className="task-inputs">
            {t.priceRange}
            <NumberField min={0} step={0.1} value={minPrice} onChange={setMinPrice} title={t.minPrice} />
            {' – '}
            <NumberField min={0} step={0.1} value={maxPrice} onChange={setMaxPrice} title={t.maxPrice} />
          </label>
          <label className="task-inputs">
            {t.minContext}
            <NumberField min={0} step={1000} value={minContext} onChange={setMinContext} />
          </label>
          <label className="task-inputs">
            {t.releasedFrom}
            <input type="date" value={releasedFrom} onChange={(e) => setReleasedFrom(e.target.value)} />
            {releasedFrom && <button className="btn" onClick={() => setReleasedFrom('')}>✕</button>}
          </label>
        </div>

        <div className="control-row wrap">
          <div className="control-group">
            <span className="control-label">{t.pointSize}</span>
            <div className="badges" role="group" aria-label={t.pointSize}>
              <button className={`badge ${sizeBy === 'none' ? 'on' : ''}`} onClick={() => setSizeBy('none')}>{t.sizeNone}</button>
              <button className={`badge ${sizeBy === 'context' ? 'on' : ''}`} onClick={() => setSizeBy('context')}>{t.sizeContext}</button>
              <button className={`badge ${sizeBy === 'speed' ? 'on' : ''}`} onClick={() => setSizeBy('speed')}>{t.sizeSpeed}</button>
              <button className={`badge ${sizeBy === 'downloads' ? 'on' : ''}`} onClick={() => setSizeBy('downloads')}>{t.sizeDownload}</button>
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} />
            {t.frontierLabels}
          </label>
        </div>


        {/* Collapsed by default: with ~140 families the chips would push the chart off screen. */}
        <details className="family-details">
          <summary className="control-label">{t.family} ({families.size}/{ALL_FAMILIES.length})</summary>
          <div className="control-row wrap family-row">
          {ALL_FAMILIES.map((f) => (
            <button key={f} className={`chip ${families.has(f) ? 'on' : ''}`} style={families.has(f) ? { borderColor: colorFor(f) } : undefined} onClick={() => toggleFamily(f)}>
              <span className="chip-dot" style={{ background: colorFor(f) }} />
              {f}
            </button>
          ))}
          <button className="chip subtle" onClick={() => setFamilies(new Set(ALL_FAMILIES))}>{t.all}</button>
          <button className="chip subtle" onClick={() => setFamilies(new Set())}>{t.none}</button>
          </div>
        </details>

        <div className="control-row wrap preset-row">
          <span className="control-label">{t.presets}</span>
          <select
            className="preset-select"
            value={presetId ?? ''}
            onChange={(e) => (e.target.value ? handleSelectPreset(e.target.value) : setPresetId(null))}
          >
            <option value="">{t.noPreset}</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          {savingPreset ? (
            <>
              <input
                className="preset-name"
                type="text"
                autoFocus
                placeholder={t.presetNamePlaceholder}
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSavePreset()
                  if (e.key === 'Escape') setSavingPreset(false)
                }}
              />
              <button className="btn" onClick={handleSavePreset}>{t.confirm}</button>
              <button className="btn" onClick={() => setSavingPreset(false)}>{t.cancel}</button>
            </>
          ) : (
            <button className="btn" onClick={() => setSavingPreset(true)}>＋ {t.savePreset}</button>
          )}
          <button className="btn" onClick={handleCopyLink} title={window.location.href}>
            {copied ? `✓ ${t.copied}` : `🔗 ${t.copyLink}`}
          </button>
          <button className="btn" onClick={resetFilters} title={t.resetFilters}>
            ↺ {t.resetFilters}
          </button>
          {presetId && (
            <button className="btn btn-danger" onClick={() => { deletePreset(presetId); setPresets(listPresets()); setPresetId(null) }}>
              🗑 {t.deletePreset}
            </button>
          )}
        </div>
      </section>
      )}

      {page === 'cost' && (
      <>
      <section className="chart-section">
        {displayedPoints.length === 0 ? (
          <div className="empty-state">{t.noResults}</div>
        ) : (
          <ParetoChart
            points={displayedPoints}
            frontier={frontier}
            frontierSlugs={frontierSlugs}
            logScale={logScale}
            colorFor={colorFor}
            metricName={metricLabelOf(t, metric)}
            xName={xNameLabelOf(t, xMetric, costView, taskInput, taskOutput, formatTokens)}
            xUnit={xMetric ? '' : costUnitLabel(costView)}
            xIsMetric={xMetric != null}
            formatScore={(v: number) => formatMetric(metric, v)}
            formatTick={(v: number) => formatAxisTick(metric, v)}
            t={t}
            onSelect={openModel}
            sizeBy={sizeBy}
            showLabels={showLabels}
            paretoOnly={paretoOnly}
            onParetoOnly={setParetoOnly}
            highlightedSlugs={new Set([...(selectedId ? [selectedId] : []), ...compareIds])}
            estimatedSlugs={new Set(displayedPoints.filter((p) => p.scoreEstimated || p.xEstimated).map((p) => p.model.slug))}
            estimatesActive={estimateMissing}
            onSvgReady={(svg) => { chartSvgRef.current = svg; setSvgReady(Boolean(svg)) }}
          />
        )}
        <div className="count-bar muted">
          {displayedPoints.length} {t.modelsShown} {t.ofTotal} {ALL_ITEMS.length} · {t.clickHint} · {t.zoomHint}
          <button className="btn" onClick={() => setShowTrend((v) => !v)} style={{ marginLeft: 12 }}>
            {showTrend ? `▲ ${t.hideTrend}` : `▼ ${t.showTrend}`}
          </button>
          <button
            className="btn"
            style={{ marginLeft: 8 }}
            disabled={!svgReady}
            title={t.downloadPng}
            onClick={async () => {
              if (!chartSvgRef.current) return
              await downloadChartPng(chartSvgRef.current, `ai-pareto-${metric}-${costView}-${new Date().toISOString().slice(0, 10)}.png`)
              triggerPngSaved()
            }}
          >
            {pngSaved ? `✓ ${t.pngSaved}` : `⬇ ${t.downloadPng}`}
          </button>
        </div>
        {showTrend && <TrendChart models={BASE_MODELS} metric={metric} metricName={metricLabelOf(t, metric)} costView={costView} taskInput={taskInput} taskOutput={taskOutput} valueScoreBase={valueScoreBase} efficiencyOpts={efficiencyOpts} t={t} />}
      </section>

      <TopValuePanel
        items={listedItems}
        metric={metric}
        costView={costView}
        taskInput={taskInput}
        taskOutput={taskOutput}
        valueScoreBase={valueScoreBase}
        efficiencyOpts={efficiencyOpts}
        t={t}
        onSelect={openModel}
        budget={budget}
        onBudgetChange={setBudget}
        sort={topValueSort}
        onSortChange={setTopValueSort}
        onCompare={(ids) => setCompareIds((prev) => [...new Set([...prev, ...ids])])}
      />
      </>
      )}

      {selected && (
        <ModelCard
          model={selected}
          metric={metric}
          frontier={frontierSlugs.has(selected.slug)}
          frontierDelta={frontierDeltas.get(selected.slug) ?? null}
          dominatedCount={dominatedCounts.get(selected.slug) ?? 0}
          costView={costView}
          taskInput={taskInput}
          taskOutput={taskOutput}
          valueScoreBase={valueScoreBase}
          efficiencyOpts={efficiencyOpts}
          t={t}
          inCompare={compareIds.includes(selected.slug)}
          frontierUpgrade={frontierUpgrade}
          comparedModels={comparedModels}
          onToggleCompare={() => toggleCompare(selected.slug)}
        />
      )}

      {(page === 'cost' || page === 'table' || page === 'compare') && (
        <>
          {page !== 'compare' && comparedModels.length > 0 && <p><a className="btn" href={hrefTo('compare')}>{chartStrings.openCompare}</a></p>}
          <ComparePanel models={ALL_ITEMS} compareIds={compareIds} costView={costView} taskInput={taskInput} taskOutput={taskOutput} valueScoreBase={valueScoreBase} efficiencyOpts={efficiencyOpts} t={t} onRemove={toggleCompare} onClear={() => setCompareIds([])} onExport={() => exportModelsCsv(ALL_ITEMS.filter((m: Model) => compareIds.includes(m.slug)), costView, taskInput, taskOutput, t, buildFilterSummary(), '-compare', efficiencyOpts)} />
          {page === 'compare' && comparedModels.length === 0 && <div className="empty-state">{chartStrings.compareEmpty} <a href={hrefTo('table')}>{chartStrings.tabs.table}</a></div>}
        </>
      )}

      {page === 'model' && !selected && <div className="empty-state">{chartStrings.modelMissing} <a href={hrefTo('table')}>{chartStrings.tabs.table}</a></div>}


      {page === 'table' && (
      <section className="table-section">
        <div className="table-head">
          <h2>{t.table}</h2>
          <button className="csv-btn" style={{ marginRight: 8 }} onClick={() => exportModelsCsv(frontier.map((p) => p.model), costView, taskInput, taskOutput, t, buildFilterSummary(), '-frontier', efficiencyOpts)} title={t.exportFrontierCsv}>
            ⬇ {t.exportFrontierCsv}
          </button>
          <button className="csv-btn" onClick={() => exportModelsCsv(visibleModels, costView, taskInput, taskOutput, t, buildFilterSummary(), '', efficiencyOpts)}>
            ⬇ {t.exportCsv}
          </button>
        </div>
        {visibleModels.length === 0 ? (
          <div className="empty-state">{t.noResults}</div>
        ) : (
          <ModelTable
            models={visibleModels}
            metric={metric}
            frontierIds={frontierSlugs}
            frontierDeltas={frontierDeltas}
            selectedId={selectedId}
            costView={costView}
            taskInput={taskInput}
            taskOutput={taskOutput}
            valueScoreBase={valueScoreBase}
            efficiencyOpts={efficiencyOpts}
            t={t}
            onSelect={openModel}
            compareIds={compareIds}
            onToggleCompare={toggleCompare}
            dominatedCounts={dominatedCounts}
            frontierUpgradeBySlug={frontierUpgradeBySlug}
            sortKey={tableSort}
            sortDesc={tableDesc}
            onSortChange={(key, desc) => { setTableSort(key); setTableDesc(desc) }}
            onAddCompare={(ids) => setCompareIds((prev) => [...new Set([...prev, ...ids])])}
            onSetCompare={(ids) => setCompareIds(ids)}
            visibleColKeys={visibleCols}
            onColsChange={(keys) => setVisibleCols(keys)}
          />
        )}
      </section>
      )}

      <footer className="footer muted">
        {t.fetchedAt}: {new Date(META.fetchedAt).toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB')} · © Artificial Analysis (Intelligence Index) · OpenRouter (pricing)
      </footer>
    </div>
  )
}
