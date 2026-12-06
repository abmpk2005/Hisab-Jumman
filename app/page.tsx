import AccountingApp from '@/components/AccountingApp';
import { ErrorBoundary } from '@/components/ErrorBoundary';

export default function HomePage() {
  return (
    <ErrorBoundary>
      <AccountingApp />
    </ErrorBoundary>
  );
}
