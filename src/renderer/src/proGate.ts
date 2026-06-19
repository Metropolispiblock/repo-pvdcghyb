import { useStore } from './store'
import type { ProFeature } from '../../shared/types'

/** Extract the feature name from a `QUOTA_EXCEEDED:<feature>` error, if present. */
export function parseQuotaError(e: unknown): ProFeature | null {
  const msg = e instanceof Error ? e.message : String(e)
  const m = msg.match(/QUOTA_EXCEEDED:(\w+)/)
  return m ? (m[1] as ProFeature) : null
}

/**
 * Run a premium action. If it fails because the free quota is exhausted, open
 * the upgrade modal instead of surfacing a raw error. Returns the action result,
 * or `undefined` when the quota gate was hit.
 */
export async function runGated<T>(
  feature: ProFeature,
  fn: () => Promise<T>
): Promise<T | undefined> {
  try {
    const result = await fn()
    useStore.getState().loadProStatus()
    return result
  } catch (e) {
    const quotaFeature = parseQuotaError(e)
    if (quotaFeature) {
      useStore.getState().showUpgrade(feature)
      return undefined
    }
    throw e
  }
}
