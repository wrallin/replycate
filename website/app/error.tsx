"use client";

import { Button } from "./components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="status-page" role="alert">
      <h1>We couldn’t load this page</h1>
      <p>Check your connection and try again.</p>
      <Button type="button" variant="primary" onClick={reset}>Try again</Button>
    </div>
  );
}
