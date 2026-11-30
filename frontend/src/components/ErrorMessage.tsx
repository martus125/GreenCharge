import { localizeError, useLanguage } from '../i18n/language';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorMessageProps {
  message: string;
  onRetry?: () => void;
}

export default function ErrorMessage({ message, onRetry }: ErrorMessageProps) {
  const { t, language } = useLanguage();
  return (
    <div className="state-panel error-panel" role="alert">
      <AlertCircle size={30} />

      <h3>{t('Something went wrong')}</h3>

      <p>{localizeError(language, message)}</p>

      {onRetry && (
        <button className="button button-secondary" onClick={onRetry}>
          <RefreshCw size={16} />
          {t('Try again')}
        </button>
      )}
    </div>
  );
}
