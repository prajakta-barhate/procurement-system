import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-slate-600">This page does not exist.</p>
      <Link to="/" className="text-brand underline underline-offset-4">
        Go to the home page
      </Link>
    </div>
  );
}
