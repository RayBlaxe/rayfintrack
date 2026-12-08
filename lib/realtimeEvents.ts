/**
 * Scoped pub/sub for cross-component realtime refresh.
 * RealtimeProvider calls triggerRefresh(topic) on Supabase events.
 * Hooks subscribe with subscribeToRefresh(fn, topics?).
 */
export type RefreshTopic =
  | 'transactions'
  | 'accounts'
  | 'budgets'
  | 'goals'
  | 'assets'
  | 'bills'
  | 'all'

type Listener = () => void

interface Subscription {
  fn: Listener
  topics?: Set<RefreshTopic>
}

const subscriptions = new Set<Subscription>()

export function subscribeToRefresh(
  fn: Listener,
  topics?: RefreshTopic[]
): () => void {
  const sub: Subscription = {
    fn,
    topics: topics && topics.length > 0 ? new Set(topics) : undefined,
  }
  subscriptions.add(sub)
  return () => {
    subscriptions.delete(sub)
  }
}

export function triggerRefresh(topic: RefreshTopic = 'all'): void {
  subscriptions.forEach((sub) => {
    if (
      topic === 'all' ||
      !sub.topics ||
      sub.topics.has('all') ||
      sub.topics.has(topic)
    ) {
      sub.fn()
    }
  })
}
