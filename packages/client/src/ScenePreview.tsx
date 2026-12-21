import { Component, type ReactNode, Suspense } from "react";

class PreviewBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (
      <p className="preview-status preview-unavailable">
        3D preview unavailable.
      </p>
    ) : (
      this.props.children
    );
  }
}

export function ScenePreview({ children }: { children: ReactNode }) {
  return (
    <PreviewBoundary>
      <Suspense
        fallback={<p className="preview-status">Loading 3D preview…</p>}
      >
        {children}
      </Suspense>
    </PreviewBoundary>
  );
}
