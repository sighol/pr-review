import { useCallback, useEffect, useMemo } from "react";
import { pickNeighbor } from "../lib/nav";
import { isResolved, type FakeThread } from "../lib/threads";
import { threadLine, useStore } from "../store";

type Kind = "any" | "unresolved";

const KEYS: Record<string, [1 | -1, Kind]> = {
  n: [1, "any"],
  p: [-1, "any"],
  N: [1, "unresolved"],
  P: [-1, "unresolved"],
};

/** Previous/next discussion buttons for the Diff toolbar, with the n/p and Shift+N/P keys. */
export function DiscussionNav() {
  const { threads, resolutions, files, currentFile, lastThreadId, tab, jumpTo } = useStore();
  const fileOrder = useMemo(() => files.map((f) => f.name), [files]);

  const isOpen = useCallback((t: FakeThread) => !isResolved(t, resolutions.get(t.id)), [resolutions]);

  const neighbor = useCallback(
    (dir: 1 | -1, kind: Kind) => {
      const keep = (t: FakeThread) => kind === "any" || isOpen(t);
      return pickNeighbor(threads, fileOrder, currentFile, lastThreadId, dir, keep);
    },
    [threads, fileOrder, currentFile, lastThreadId, isOpen],
  );

  const prevAny = neighbor(-1, "any");
  const nextAny = neighbor(1, "any");
  const prevOpen = neighbor(-1, "unresolved");
  const nextOpen = neighbor(1, "unresolved");

  const go = useCallback(
    (dir: 1 | -1, kind: Kind) => {
      const target = neighbor(dir, kind);
      if (!target?.file) return;
      jumpTo(target.file, target.side, threadLine(target), target.id);
    },
    [neighbor, jumpTo],
  );

  useEffect(() => {
    if (tab !== "diff") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      const action = KEYS[e.key];
      if (!action) return;
      e.preventDefault();
      go(...action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, go]);

  return (
    <div className="nav-group" role="group" aria-label="Discussion navigation">
      <button disabled={!prevAny} title="Previous discussion (p)" onClick={() => go(-1, "any")}>
        ◀&nbsp;Discussion
      </button>
      <button disabled={!nextAny} title="Next discussion (n)" onClick={() => go(1, "any")}>
        Discussion&nbsp;▶
      </button>
      <button disabled={!prevOpen} title="Previous unresolved discussion (Shift+P)" onClick={() => go(-1, "unresolved")}>
        ◀&nbsp;Unresolved
      </button>
      <button disabled={!nextOpen} title="Next unresolved discussion (Shift+N)" onClick={() => go(1, "unresolved")}>
        Unresolved&nbsp;▶
      </button>
    </div>
  );
}
