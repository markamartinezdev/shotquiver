import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createJourney, journeySession } from '../domain/journeys'
import { indoor300 } from '../domain/rounds'
import { createSession } from '../domain/scoring'
import { loadJourneys, loadSessions, saveJournal } from './storage'

describe('Journey storage and migration', () => {
  it('preserves a version-1 journal while upgrading and saves journey links atomically', async () => {
    const old = createSession()
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('trueflight', 1)
      request.onupgradeneeded = () =>
        request.result.createObjectStore('sessions', { keyPath: 'id' })
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result,
          tx = db.transaction('sessions', 'readwrite')
        tx.objectStore('sessions').put(old)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => reject(tx.error)
      }
    })
    expect(await loadSessions()).toEqual([old])
    expect(await loadJourneys()).toEqual([])
    const j = { ...createJourney(indoor300), name: 'Competition' },
      s = journeySession(j)
    await saveJournal([s], [j])
    expect(await loadJourneys()).toEqual([j])
    expect((await loadSessions()).find((entry) => entry.id === s.id)).toEqual(s)
    await saveJournal(
      [{ ...s, notes: 'Old backup' }],
      [{ ...j, name: 'Old name' }],
      true
    )
    expect((await loadJourneys())[0].name).toBe('Competition')
    expect(
      (await loadSessions()).find((entry) => entry.id === s.id)?.notes
    ).toBe('')
    await saveJournal([], [{ ...j, archived: true }])
    expect((await loadJourneys())[0].archived).toBe(true)
    expect((await loadSessions()).find((entry) => entry.id === old.id)).toEqual(
      old
    )
  })
  it('rolls back both stores when an import transaction fails', async () => {
    const j = { ...createJourney(indoor300), name: 'Rollback' },
      s = journeySession(j)
    await expect(saveJournal([s, s], [j], true)).rejects.toBeDefined()
    expect((await loadJourneys()).some((entry) => entry.id === j.id)).toBe(
      false
    )
    expect((await loadSessions()).some((entry) => entry.id === s.id)).toBe(
      false
    )
  })
})
