import type { JsonValue } from '@hrms/domain';
import { cn } from '@hrms/ui-web';
import { useMemo, type ReactNode } from 'react';
import {
  diffJson,
  summarizeDiff,
  type DiffEntry,
  type DiffNode,
  type DiffStatus,
} from '../lib/json-diff';

export interface JsonDiffProps {
  /** `undefined`: the value did not exist (everything is added). */
  before: JsonValue | undefined;
  /** `undefined`: the value no longer exists (everything is removed). */
  after: JsonValue | undefined;
  /** Hide unchanged keys. Default false. */
  hideUnchanged?: boolean;
  /** Accessible name of the diff region. */
  label?: string;
  className?: string;
}

const STATUS_STYLES: Readonly<Record<DiffStatus, { line: string; marker: string; sign: string }>> =
  {
    added: {
      line: 'bg-secondary-soft text-secondary-strong',
      marker: 'text-secondary-strong',
      sign: '+',
    },
    removed: {
      line: 'bg-destructive-soft text-destructive-strong',
      marker: 'text-destructive-strong',
      sign: '−',
    },
    changed: {
      line: 'bg-tertiary-soft text-tertiary-strong',
      marker: 'text-tertiary-strong',
      sign: '~',
    },
    unchanged: { line: 'text-muted-foreground', marker: 'text-muted-foreground', sign: ' ' },
  };

const STATUS_TEXT: Readonly<Record<DiffStatus, string>> = {
  added: 'added',
  removed: 'removed',
  changed: 'changed',
  unchanged: 'unchanged',
};

function formatScalar(value: JsonValue | undefined): string {
  if (value === undefined) return '';
  return JSON.stringify(value);
}

function Line({
  status,
  depth,
  children,
  emphasize = true,
}: {
  status: DiffStatus;
  depth: number;
  children: ReactNode;
  /** Color the line background (leaves and added / removed containers). */
  emphasize?: boolean;
}) {
  const style = STATUS_STYLES[status];
  return (
    <div
      data-status={status}
      className={cn('flex min-w-max gap-2 px-2 py-0.5', emphasize ? style.line : 'text-foreground')}
    >
      <span aria-hidden className={cn('w-3 shrink-0 select-none', style.marker)}>
        {style.sign}
      </span>
      {status === 'unchanged' ? null : <span className="sr-only">{STATUS_TEXT[status]}:</span>}
      <span style={{ paddingLeft: `${depth * 1.25}rem` }} className="whitespace-pre">
        {children}
      </span>
    </div>
  );
}

function Key({ name, isIndex }: { name: string | null; isIndex: boolean }) {
  if (name === null) return null;
  return <span className="font-semibold">{isIndex ? `[${name}]` : name}: </span>;
}

function NodeLines({
  name,
  node,
  depth,
  isIndex,
  hideUnchanged,
}: {
  name: string | null;
  node: DiffNode;
  depth: number;
  isIndex: boolean;
  hideUnchanged: boolean;
}) {
  if (hideUnchanged && depth > 0 && node.status === 'unchanged') return null;

  if (node.kind === 'value') {
    return (
      <Line status={node.status} depth={depth}>
        <Key name={name} isIndex={isIndex} />
        {node.status === 'changed' ? (
          <>
            <del className="decoration-current/60 opacity-80">{formatScalar(node.before)}</del>
            <span aria-hidden> → </span>
            <span className="sr-only"> to </span>
            <ins className="font-medium no-underline">{formatScalar(node.after)}</ins>
          </>
        ) : (
          formatScalar(node.status === 'removed' ? node.before : node.after)
        )}
      </Line>
    );
  }

  const [open, close] = node.kind === 'array' ? ['[', ']'] : ['{', '}'];
  const whole = node.status === 'added' || node.status === 'removed';
  return (
    <>
      <Line status={node.status} depth={depth} emphasize={whole}>
        <Key name={name} isIndex={isIndex} />
        {node.children.length === 0 ? `${open}${close}` : open}
      </Line>
      {node.children.length === 0 ? null : (
        <>
          {node.children.map((child: DiffEntry) => (
            <NodeLines
              key={child.key}
              name={child.key}
              node={child.node}
              depth={depth + 1}
              isIndex={node.kind === 'array'}
              hideUnchanged={hideUnchanged}
            />
          ))}
          <Line status={whole ? node.status : 'unchanged'} depth={depth} emphasize={whole}>
            <span aria-hidden>{close}</span>
          </Line>
        </>
      )}
    </>
  );
}

/**
 * Before / after viewer for JSON values: added keys in green, removed in red, changed in
 * amber (old value struck through → new value). Colors are token pairs, readable in light
 * and dark; each changed line also has a +/−/~ marker and a screen-reader label.
 */
export function JsonDiff({
  before,
  after,
  hideUnchanged = false,
  label = 'Changes',
  className,
}: JsonDiffProps) {
  const node = useMemo(() => diffJson(before, after), [before, after]);
  const summary = summarizeDiff(node);
  const parts = [
    summary.added ? `${summary.added} added` : null,
    summary.removed ? `${summary.removed} removed` : null,
    summary.changed ? `${summary.changed} changed` : null,
  ].filter(Boolean);

  return (
    <figure className={cn('space-y-2', className)}>
      <figcaption className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span>{parts.length > 0 ? parts.join(' · ') : 'No differences'}</span>
        <span aria-hidden className="flex items-center gap-2">
          <Legend status="added" />
          <Legend status="removed" />
          <Legend status="changed" />
        </span>
      </figcaption>
      <div
        role="group"
        aria-label={label}
        className="border-border bg-background overflow-x-auto rounded-md border py-1 font-mono text-xs leading-5"
      >
        <NodeLines
          name={null}
          node={node}
          depth={0}
          isIndex={false}
          hideUnchanged={hideUnchanged}
        />
      </div>
    </figure>
  );
}

function Legend({ status }: { status: DiffStatus }) {
  return (
    <span className={cn('rounded px-1.5 py-0.5 font-mono', STATUS_STYLES[status].line)}>
      {STATUS_STYLES[status].sign} {STATUS_TEXT[status]}
    </span>
  );
}
