import { useTranslation } from 'react-i18next'
import './PreviewPanel.css'

/** Shown beside the finished model until the learner starts folding. */
export function PreviewPanel({ stepCount, onStart }: { stepCount: number; onStart: () => void }) {
  const { t } = useTranslation()

  return (
    <div className="preview">
      <p className="preview__title">{t('preview.title')}</p>
      <p className="preview__text">{t('preview.text')}</p>
      <button type="button" className="preview__start" onClick={onStart}>
        {t('preview.start')} · {t('model.steps', { count: stepCount })}
      </button>
      <p className="preview__hint">{t('preview.hint')}</p>
    </div>
  )
}
