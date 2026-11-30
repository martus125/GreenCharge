import { LoaderCircle } from 'lucide-react';
import { useLanguage } from '../i18n/language';

interface LoadingStateProps {
  message?: string;
}

export default function LoadingState({ message = 'Loading data...' }: LoadingStateProps) {
  const { t } = useLanguage();
  return (
    <div className="state-panel" role="status">
      <LoaderCircle className="spinner" size={32} />

      <p>{t(message)}</p>
    </div>
  );
}
