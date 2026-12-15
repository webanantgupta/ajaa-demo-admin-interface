import { ErrorPage } from './error-page';

/** Shown when someone opens a page their permissions do not cover (the API refuses it too). */
export function Forbidden() {
  return <ErrorPage kind="403" inline />;
}
