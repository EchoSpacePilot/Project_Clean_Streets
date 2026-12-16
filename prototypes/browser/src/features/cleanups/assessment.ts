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

export function assessHandling(observation: Observation, image: ImageAssessment): Handling {
  if (observation === 'bulky' || observation === 'hazard' || observation === 'unknown'
    || image === 'bulky' || image === 'hazard' || image === 'uncertain') return 'specialist'
  return observation === 'many' || image === 'many' ? 'team' : 'individual'
}
