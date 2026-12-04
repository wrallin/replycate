import { ButtonLink } from "./components/ui/button";

export default function NotFound() {
  return (
    <main className="status-page">
      <h1>Page not found</h1>
      <p>This link may be out of date, or the project may belong to another account.</p>
      <ButtonLink variant="primary" href="/projects">Back to projects</ButtonLink>
    </main>
  );
}
