import type { UpsertWorkoutSetPayload } from '@/services/fitusApi'

/**
 * Lightweight IndexedDB offline draft store for active workout set mutations.
 * Never stores access tokens, refresh tokens, or sensitive account credentials.
 */

const DB_NAME = 'fitus_workout_drafts'
const DB_VERSION = 1
const STORE_NAME = 'pending_sets'

export interface PendingSetMutation {
  key: string // `${sessionId}:${setId}`
  sessionId: string
  setId: string
  payload: UpsertWorkoutSetPayload
  updatedAt: number
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' })
        store.createIndex('sessionId', 'sessionId', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Failed to open draft DB'))
  })
}

export async function savePendingSet(
  sessionId: string,
  setId: string,
  payload: UpsertWorkoutSetPayload,
): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const entry: PendingSetMutation = {
        key: `${sessionId}:${setId}`,
        sessionId,
        setId,
        payload,
        updatedAt: Date.now(),
      }
      tx.objectStore(STORE_NAME).put(entry)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Gracefully degrade when storage is unavailable/blocked
  }
}

export async function removePendingSet(sessionId: string, setId: string): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(`${sessionId}:${setId}`)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Ignore storage errors
  }
}

export async function listPendingSets(sessionId: string): Promise<PendingSetMutation[]> {
  try {
    const db = await openDb()
    const items = await new Promise<PendingSetMutation[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const idx = tx.objectStore(STORE_NAME).index('sessionId')
      const req = idx.getAll(IDBKeyRange.only(sessionId))
      req.onsuccess = () => resolve((req.result as PendingSetMutation[]) ?? [])
      req.onerror = () => reject(req.error)
    })
    db.close()
    return items.sort((a, b) => a.updatedAt - b.updatedAt)
  } catch {
    return []
  }
}

export async function clearSessionDrafts(sessionId: string): Promise<void> {
  const items = await listPendingSets(sessionId)
  await Promise.all(items.map((item) => removePendingSet(sessionId, item.setId)))
}
