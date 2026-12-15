import { ErrorPage } from '@/components/error-page';

export function NotFound() {
  return <ErrorPage kind="404" inline />;
}
