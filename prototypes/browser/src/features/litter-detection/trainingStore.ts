import type { TrainingExample } from './training'

const database = 'clean-streets-litter-training'
const storeName = 'corrections'
const maxExamples = 500

function openTrainingStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(storeName, { keyPath: 'fingerprint' })
      store.createIndex('savedAt', 'savedAt')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function listTrainingExamples(): Promise<TrainingExample[]> {
  const db = await openTrainingStore()
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(storeName).objectStore(storeName).getAll()
      request.onsuccess = () => resolve(request.result as TrainingExample[])
      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
}

export async function saveTrainingExamples(examples: TrainingExample[]) {
  const db = await openTrainingStore()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite')
      const store = transaction.objectStore(storeName)
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error)
      for (const example of examples) store.put(example)
      const keys = store.index('savedAt').getAllKeys()
      keys.onsuccess = () => {
        const excess = Math.max(0, keys.result.length - maxExamples)
        for (const key of keys.result.slice(0, excess)) store.delete(key)
      }
    })
  } finally {
    db.close()
  }
}
