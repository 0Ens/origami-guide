import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { ModelSummary } from '../api/types'
import { ModelPreview } from './ModelPreview'

export function ModelCard({ model }: { model: ModelSummary }) {
  const { t } = useTranslation()

  return (
    <Link to={`/models/${model.slug}`} className="model-card">
      <ModelPreview model={model} size={104} />
      <div className="model-card__body">
        <h2>{model.title}</h2>
        <p>{model.summary}</p>
        <div className="model-card__meta">
          <span className={`badge badge--${model.difficulty.toLowerCase()}`}>
            {t(`difficulty.${model.difficulty}`)}
          </span>
          <span>{t('model.steps', { count: model.stepCount })}</span>
          <span>{t('paper.size', { size: model.paper.sizeCm })}</span>
        </div>
      </div>
    </Link>
  )
}
