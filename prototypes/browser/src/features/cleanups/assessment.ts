export const observations = {
  small: 'Wenige kleine Fundstücke, keine erkennbare Gefahr',
  many: 'Viele kleine Fundstücke, keine erkennbare Gefahr',
  bulky: 'Sperrige oder schwere Gegenstände',
  hazard: 'Möglicherweise gefährlicher Abfall',
  unknown: 'Ich kann die Stelle nicht einschätzen',
} as const

export type Observation = keyof typeof observations
export type ImageAssessment = 'small' | 'many' | 'bulky' | 'hazard' | 'uncertain'
export type Handling = 'individual' | 'team' | 'specialist'

export const handlingLabels: Record<Handling, string> = {
  individual: '1 · Einzelperson',
  team: '2 · Gruppe empfohlen',
  specialist: '3 · Fachstelle empfohlen',
}

export function handlingLabel(handling: string | null) {
  return handling === 'individual' || handling === 'team' || handling === 'specialist' ? handlingLabels[handling] : undefined
}

export function assessHandling(observation: Observation, image: ImageAssessment): { level: Handling; reason: string } {
  if (observation === 'hazard') return { level: 'specialist', reason: 'Vor Ort wurde möglicherweise gefährlicher Abfall gemeldet.' }
  if (image === 'hazard') return { level: 'specialist', reason: 'Das Foto enthält Hinweise auf gefährlichen Abfall.' }
  if (observation === 'bulky') return { level: 'specialist', reason: 'Vor Ort wurden sperrige oder schwere Gegenstände gemeldet.' }
  if (image === 'bulky') return { level: 'specialist', reason: 'Das Foto enthält Hinweise auf sperrige Gegenstände.' }
  if (observation === 'unknown') return { level: 'specialist', reason: 'Die Situation vor Ort ist unklar.' }
  if (image === 'uncertain') return { level: 'specialist', reason: 'Es liegt keine eindeutige Bildanalyse vor.' }
  if (observation === 'many' || image === 'many') return { level: 'team', reason: 'Für die Menge an Fundstücken ist eine Gruppe empfohlen.' }
  return { level: 'individual', reason: 'Die Einstufung beruht auf den kleinen Fundstücken im Foto und deiner Angabe vor Ort.' }
}
