import { bowTypes, type EquipmentSetup } from './types'

export function validateEquipment(value: unknown): EquipmentSetup {
  if (!value || typeof value !== 'object')
    throw new Error('Invalid equipment setup.')
  const setup = value as EquipmentSetup
  if (
    typeof setup.id !== 'string' ||
    !setup.id ||
    setup.id.length > 100 ||
    !bowTypes.includes(setup.bowType) ||
    (setup.arrowDiameterMm !== null &&
      (!Number.isFinite(setup.arrowDiameterMm) ||
        setup.arrowDiameterMm <= 0 ||
        setup.arrowDiameterMm > 15))
  )
    throw new Error(
      'Choose a bow type and use an arrow diameter above 0 and at most 15 mm.'
    )
  const clean = (field: keyof EquipmentSetup, max: number) => {
    const text = setup[field]
    if (typeof text !== 'string' || text.length > max)
      throw new Error('Invalid equipment details.')
    return text.trim()
  }
  const name = clean('name', 80)
  if (!name) throw new Error('Give the setup a name.')
  return {
    id: setup.id,
    name,
    bowType: setup.bowType,
    arrowDiameterMm: setup.arrowDiameterMm,
    limbWeightLb: clean('limbWeightLb', 60),
    arrowLengthIn: clean('arrowLengthIn', 60),
    arrowSpine: clean('arrowSpine', 60),
    bowLengthIn: clean('bowLengthIn', 60),
    arrowMaterial: clean('arrowMaterial', 80),
    notes: clean('notes', 500),
  }
}
