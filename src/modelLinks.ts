/** External pages of a model, when it has them. Pure. */
import type { Model } from './types'

export function modelLinks(m: Model): { openRouter: string | null; artificialAnalysis: string | null } {
  // A subscription links to the model its plan is built on.
  const id = m.isSubscription ? m.subscription?.modelId : m.id
  const slug = m.isSubscription ? m.subscription?.modelSlug : m.slug
  // "aa:" rows are not on OpenRouter; undated OpenRouter rows are not on Artificial Analysis.
  const onOpenRouter = !!id && !id.startsWith('aa:')
  const onAa = !!slug && (m.isSubscription || m.released != null || !onOpenRouter)
  return {
    openRouter: onOpenRouter ? `https://openrouter.ai/${id}` : null,
    artificialAnalysis: onAa ? `https://artificialanalysis.ai/models/${slug}` : null,
  }
}
