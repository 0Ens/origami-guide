import { lazy, Suspense, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import type { ModelSummary } from '../api/types'
import { useApi } from '../api/useApi'
import { modelSequence } from '../steps/modelSequence'
import { PaperSwatch } from './PaperSwatch'

const PaperThumbnail = lazy(() => import('../viewer/PaperThumbnail'))

/**
 * The finished model in 3D, so a learner sees what they would make before
 * choosing. The list has no fold data, so each card loads its own model;
 * until then, or if it cannot be folded, the paper swatch stands in.
 */
export function ModelPreview({ model, size }: { model: ModelSummary; size: number }) {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'en'
  const detail = useApi(`model:${model.slug}:${language}`, (signal) => api.getModel(model.slug, language, signal))
  const steps = detail.status === 'success' ? detail.data.steps : null
  const folded = useMemo(() => (steps ? modelSequence(steps) : null), [steps])

  const swatch = <PaperSwatch paper={model.paper} size={size * 0.6} />
  return (
    <div className="model-preview" style={{ width: size, height: size }} aria-hidden="true">
      {folded?.ok ? (
        <Suspense fallback={swatch}>
          <PaperThumbnail
            sequence={folded.sequence}
            frontColor={model.paper.frontColor}
            backColor={model.paper.backColor}
          />
        </Suspense>
      ) : (
        swatch
      )}
    </div>
  )
}
