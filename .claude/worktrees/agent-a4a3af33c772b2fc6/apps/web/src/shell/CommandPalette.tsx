'use client';

import {
  Button,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  cn,
} from '@hrms/ui-web';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { NavSection } from './navigation';

const noopSubscribe = () => () => undefined;

/** Apple platforms show ⌘K, others Ctrl K (decided after hydration). */
function useIsApplePlatform(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => false,
  );
}

/**
 * Global search shell: a button in the topbar plus ⌘K / Ctrl+K, opening a command palette
 * that lists the navigation destinations. Entity search (employees, requests…) plugs in
 * with the features.
 */
export function CommandPalette({
  sections,
  className,
}: {
  sections: readonly NavSection[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const isApple = useIsApplePlatform();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-label="Search"
        aria-keyshortcuts="Meta+K Control+K"
        onClick={() => {
          setOpen(true);
        }}
        className={cn(
          'text-muted-foreground w-9 justify-start px-0 shadow-none sm:w-56 sm:px-3',
          className,
        )}
      >
        <Search aria-hidden className="mx-auto sm:mx-0" />
        <span className="hidden flex-1 text-left sm:inline">Search…</span>
        <kbd className="border-border bg-background hidden rounded-sm border px-1.5 font-mono text-xs sm:inline">
          {isApple ? '⌘K' : 'Ctrl K'}
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Jump to a page">
        <CommandInput placeholder="Search pages…" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          {sections.map(({ group, items }) => (
            <CommandGroup key={group} heading={group}>
              {items.map(({ id, label, href, icon: Icon }) => (
                <CommandItem
                  key={id}
                  value={`${label} ${group}`}
                  onSelect={() => {
                    setOpen(false);
                    router.push(href);
                  }}
                >
                  <Icon aria-hidden className="text-muted-foreground" />
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
