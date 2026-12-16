import { backend, supabase } from '../../lib/supabase/client'
import type { Tables } from '../../lib/supabase/database.types'

export type AachenExample = Tables<'aachen_map_examples'>
export const aachenExampleColor = '#176794'
export const aachenPhotoBucket = 'aachen-report-photos'

export async function listAachenExamples({ localPreview = false } = {}) {
  if (import.meta.env.DEV && localPreview && !supabase) {
    const previews = import.meta.glob<AachenExample[]>('../../../aachen-map-examples.local.json', { import: 'default' })
    const loadPreview = Object.values(previews)[0]
    return loadPreview ? loadPreview() : []
  }

  const examples: AachenExample[] = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await backend().from('aachen_map_examples').select()
      .order('id').range(offset, offset + pageSize - 1)
    if (error) throw error
    examples.push(...data)
    if (data.length < pageSize) return examples
  }
}
