import { useEffect, useState, type MouseEvent } from "react";
import { ExternalLink } from "../components/ExternalLink";
import { FileMatrix } from "../components/FileMatrix";
import { Markdown } from "../components/Markdown";
import { ThreadBox } from "../components/ThreadBox";
import { authorColor } from "../lib/authorColor";
import { placeable } from "../lib/range";
import { CONVERSATION_ID, isResolved, newCount, sortThreads, type FakeThread, type PrStatus } from "../lib/threads";
import { threadLine, useStore } from "../store";

const excerpt = (s: string) => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > 90 ? `${flat.slice(0, 90)}…` : flat;
};

const STATUS_LABEL: Record<PrStatus, string> = {
  draft: "Draft",
  open: "Ready for review",
  merged: "Merged",
  closed: "Closed",
};

export function SummaryTab() {
  const { files, threads, resolutions, jumpTo, pr, resolveThread, reopenThread } = useStore();
  const [menu, setMenu] = useState<{ thread: FakeThread; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);

  const lineThreads = sortThreads(
    threads.filter((t) => t.file !== null),
    resolutions,
  );
  const added = files.reduce((sum, f) => sum + f.added, 0);
  const removed = files.reduce((sum, f) => sum + f.removed, 0);
  const conversation = threads.find((t) => t.id === CONVERSATION_ID);
  const open = lineThreads.filter((t) => !isResolved(t, resolutions.get(t.id)));
  const withNew = open.filter((t) => newCount(t, resolutions.get(t.id)) > 0);

  return (
    <div className="page">
      <h1>
        {pr.title} <span className="pr-number">#{pr.number}</span>
      </h1>
      <p className="muted">
        opened by <strong style={{ color: authorColor(pr.author) }}>{pr.author}</strong> ·{" "}
        <span className={`pr-state pr-state-${pr.status}`}>{STATUS_LABEL[pr.status]}</span>
        {" · "}
        <span className="mx-stat">
          <span className="add">+{added}</span>/<span className="del">-{removed}</span>
        </span>
        {pr.url && (
          <>
            {" · "}
            <ExternalLink className="pr-link" href={pr.url}>
              Go to GitHub
            </ExternalLink>
          </>
        )}
      </p>
      <section className="card">
        <Markdown text={pr.body} />
      </section>

      <h2>Files</h2>
      <FileMatrix />

      <h2>Discussions on code</h2>
      <p className="muted">
        {open.length} open · {withNew.length} with new comments · {lineThreads.length - open.length} resolved
      </p>
      <div className="index">
        {lineThreads.map((t) => {
          const r = resolutions.get(t.id);
          const resolved = isResolved(t, r);
          const n = newCount(t, r);
          const onContextMenu = (e: MouseEvent) => {
            e.preventDefault();
            setMenu({ thread: t, x: e.clientX, y: e.clientY });
          };
          const url = t.comments[0]?.url;
          const head = (
            <>
              <span className={`status ${resolved ? "resolved" : "open"}`}>{resolved ? "✓ Resolved" : "● Open"}</span>
              {n > 0 && <span className="badge-new">{n} new</span>}
              <span className="loc">
                {t.file}:{threadLine(t)}{t.line === null ? " (outdated)" : ""}
              </span>
            </>
          );
          const excerptText = <span className="excerpt">{excerpt(t.comments[t.comments.length - 1].body)}</span>;
          if (!placeable(t)) {
            return (
              <div
                className="index-row unplaceable"
                key={t.id}
                onContextMenu={onContextMenu}
                title="Written on a commit that is no longer in the PR (force-pushed away), so it can't be shown in a diff"
              >
                {head}
                <span className="gh-status" title="GitHub's own resolved flag">
                  GitHub: {t.githubResolved ? "resolved" : "unresolved"}
                </span>
                {excerptText}
                {url ? (
                  <ExternalLink className="jump" href={url}>
                    Open on GitHub ↗
                  </ExternalLink>
                ) : (
                  <span className="muted">not in the diff</span>
                )}
              </div>
            );
          }
          return (
            <button
              className="index-row"
              key={t.id}
              onClick={() => jumpTo(t.file!, t.side, threadLine(t), t.id)}
              onContextMenu={onContextMenu}
            >
              {head}
              {excerptText}
              <span className="jump">Jump →</span>
            </button>
          );
        })}
      </div>
      {menu && (
        <>
          <div className="ft-menu-backdrop" onClick={() => setMenu(null)} onContextMenu={(e) => e.preventDefault()} />
          <div className="ft-menu" style={{ left: menu.x, top: menu.y }}>
            {isResolved(menu.thread, resolutions.get(menu.thread.id)) ? (
              <button
                onClick={() => {
                  reopenThread(menu.thread);
                  setMenu(null);
                }}
              >
                Reopen
              </button>
            ) : (
              <button
                onClick={() => {
                  resolveThread(menu.thread);
                  setMenu(null);
                }}
              >
                Resolve
              </button>
            )}
          </div>
        </>
      )}

      {conversation && (
        <>
          <h2>Activity</h2>
          <div className="conversation">
            <ThreadBox thread={conversation} resolveAtBottom />
          </div>
        </>
      )}
    </div>
  );
}
