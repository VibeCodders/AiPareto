/** The model a subscription plan is built on. Pure. */
import type { Model, SubscriptionPlan } from './types'

/**
 * The exact variant the plan names, else any variant of its model, else nothing:
 * a plan must never borrow the scores of an unrelated model.
 */
export function planModel(models: Model[], plan: Pick<SubscriptionPlan, 'modelSlug' | 'modelId'>): Model | null {
  return models.find((m) => m.slug === plan.modelSlug) ?? models.find((m) => m.id === plan.modelId) ?? null
}
