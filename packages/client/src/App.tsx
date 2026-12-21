import { Component, lazy, type ReactNode, Suspense } from "react";

const TablePreview = lazy(() => import("./TablePreview"));

class PreviewBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <p className="preview-status">3D preview unavailable.</p>;
    }

    return this.props.children;
  }
}

export function App() {
  return (
    <div className="arcade">
      <header className="masthead">
        <span aria-hidden="true" className="arcade-mark">
          ◆
        </span>
        <span>Tabletop Arcade</span>
      </header>

      <main className="hero">
        <div className="hero-copy">
          <h1>Blackjack</h1>
          <p>
            The first game coming to Tabletop Arcade. Take a seat at a 3D table
            and play with friends right in your browser.
          </p>
        </div>
        <figure className="preview">
          <div className="preview-scene">
            <PreviewBoundary>
              <Suspense
                fallback={<p className="preview-status">Loading 3D preview…</p>}
              >
                <TablePreview />
              </Suspense>
            </PreviewBoundary>
          </div>
          <figcaption>3D table preview</figcaption>
        </figure>
      </main>
    </div>
  );
}
