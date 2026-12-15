import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Attestation, HistoryItem, Watch } from './types'

async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
const save = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v))

export const store = {
  history: () => load<HistoryItem[]>('history', []),
  async addHistory(h: HistoryItem) {
    const list = (await store.history()).filter((x) => x.mint !== h.mint)
    await save('history', [h, ...list].slice(0, 30))
  },
  watches: () => load<Watch[]>('watches', []),
  saveWatches: (w: Watch[]) => save('watches', w),
  async upsertWatch(w: Watch) {
    const list = (await store.watches()).filter((x) => x.mint !== w.mint)
    await save('watches', [w, ...list])
  },
  async removeWatch(mint: string) {
    await save('watches', (await store.watches()).filter((x) => x.mint !== mint))
  },
  attestations: () => load<Attestation[]>('attestations', []),
  async addAttestation(a: Attestation) {
    await save('attestations', [a, ...(await store.attestations())].slice(0, 50))
  },
  async updateAttestation(signature: string, patch: Partial<Attestation>) {
    const list = await store.attestations()
    await save('attestations', list.map((a) => (a.signature === signature ? { ...a, ...patch } : a)))
  },
}
