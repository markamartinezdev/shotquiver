import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createJourney, journeySession } from '../domain/journeys'
import { indoor300 } from '../domain/rounds'
import { createSession } from '../domain/scoring'
import {
  loadEquipment,
  loadJourneys,
  loadSessions,
  saveJournal,
} from './storage'
import { makeBackup, parseArchive } from './backup'
import { validateEquipment } from '../domain/equipment'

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
  it('inherits a setup, keeps historical snapshots, and restores equipment from JSON', async () => {
    const setup = validateEquipment({
      id: 'indoor-kit',
      name: 'Indoor kit',
      bowType: 'Barebow',
      limbWeightLb: '32',
      arrowDiameterMm: 5.2,
      arrowLengthIn: '28.5',
      arrowSpine: '600',
      bowLengthIn: '68',
      arrowMaterial: 'Carbon',
      notes: '',
    })
    const journey = {
      ...createJourney(indoor300),
      name: 'Indoor league',
      equipmentSetup: setup,
    }
    const session = journeySession(journey)
    expect(session.shaftDiameterMm).toBe(5.2)
    expect(session.equipmentSetup).toEqual(setup)
    expect(session.equipmentSetup).not.toBe(setup)
    const backup = parseArchive(
      JSON.stringify(makeBackup([session], [journey], [setup]))
    )
    await saveJournal(backup.sessions, backup.journeys, true, backup.equipment)
    await saveJournal([], [], false, [
      { ...setup, name: 'Renamed kit', arrowDiameterMm: 6 },
    ])
    expect(await loadEquipment()).toMatchObject([{ name: 'Renamed kit' }])
    await saveJournal([], [], false, [], [setup.id])
    expect(await loadEquipment()).toEqual([])
    expect(
      (await loadSessions()).find((s) => s.id === session.id)?.equipmentSetup
    ).toEqual(setup)
    expect(
      (await loadJourneys()).find((j) => j.id === journey.id)?.equipmentSetup
    ).toEqual(setup)
  })
})
