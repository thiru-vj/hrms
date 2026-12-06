'use client';

import { useResetDemoData, useSessionActions } from '@hrms/app-core';
import type { DataMode } from '@hrms/app-core';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  cn,
  toast,
} from '@hrms/ui-web';
import { ArrowLeftRight, LogOut, Palette, RotateCcw, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { env } from '@/config/env';
import { routes } from '@/lib/routes';
import { markIntentionalSignOut } from './sign-out-intent';
import { ThemeRadioItems } from './ThemeToggle';

export interface UserMenuUser {
  name: string;
  /** Secondary line under the name (email). */
  detail?: string;
  /** Role label shown as a badge, e.g. "Manager". */
  role?: string;
  avatarUrl?: string;
}

export interface UserMenuProps {
  user: UserMenuUser;
  mode: DataMode;
  className?: string;
}

const MODE_LABELS: Record<DataMode, string> = { demo: 'Demo', live: 'Live' };

type Confirm = 'switch-mode' | 'reset-demo' | null;

/**
 * Avatar button with the account menu: profile, theme, "Switch mode" (logout → clear cache →
 * rebuild services → login page, doc 11 §8), "Reset demo data" (demo only) and log out.
 * Destructive actions are confirmed first.
 */
export function UserMenu({ user, mode, className }: UserMenuProps) {
  const router = useRouter();
  const actions = useSessionActions();
  const resetDemoData = useResetDemoData();
  const [confirm, setConfirm] = useState<Confirm>(null);

  /** The mode "Switch mode" goes to; with a single enabled mode it only signs out. */
  const otherMode = env.dataModes.find((m) => m !== mode) ?? null;

  const signOut = async (action: () => Promise<void>) => {
    markIntentionalSignOut();
    try {
      await action();
    } catch {
      // A failed build of the new mode is shown on the login page (services error state).
    }
    router.replace(routes.login());
  };

  const onSwitchMode = () =>
    signOut(() => (otherMode ? actions.switchMode(otherMode) : actions.logout()));

  const onResetDemoData = async () => {
    try {
      await resetDemoData.mutateAsync();
      toast.success('Demo data reset', {
        description: 'Everything is back to the original sample data.',
      });
    } catch (error) {
      toast.error('Could not reset the demo data', {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Account menu for ${user.name}`}
          className={cn(
            'focus-visible:ring-ring focus-visible:ring-offset-background rounded-full focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
            className,
          )}
        >
          <Avatar className="size-8">
            {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" /> : null}
            <AvatarFallback name={user.name} className="text-xs" />
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="flex flex-col gap-1">
            <span className="flex items-center gap-2">
              <span className="text-foreground truncate font-medium">{user.name}</span>
              {user.role ? (
                <Badge tone="muted" className="ml-auto">
                  {user.role}
                </Badge>
              ) : null}
            </span>
            {user.detail ? (
              <span className="text-muted-foreground truncate text-xs font-normal">
                {user.detail}
              </span>
            ) : null}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link href={routes.profile}>
                <UserRound aria-hidden />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Palette aria-hidden className="text-muted-foreground size-4" />
                Theme
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-40">
                <ThemeRadioItems />
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              onSelect={() => {
                setConfirm('switch-mode');
              }}
            >
              <ArrowLeftRight aria-hidden />
              Switch mode
            </DropdownMenuItem>
            {mode === 'demo' ? (
              <DropdownMenuItem
                disabled={resetDemoData.isPending}
                onSelect={() => {
                  setConfirm('reset-demo');
                }}
              >
                <RotateCcw aria-hidden />
                Reset demo data
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void signOut(() => actions.logout())}>
            <LogOut aria-hidden />
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
      >
        <AlertDialogContent>
          {confirm === 'reset-demo' ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Reset demo data?</AlertDialogTitle>
                <AlertDialogDescription>
                  Every change made in this browser (leave requests, check-ins, edits) is discarded
                  and the original sample data is restored. You stay signed in.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => void onResetDemoData()}>
                  Reset data
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {otherMode ? `Switch to ${MODE_LABELS[otherMode]} mode?` : 'Switch mode?'}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  You will be signed out and returned to the sign-in page
                  {otherMode
                    ? `, where you can sign in to ${MODE_LABELS[otherMode]} mode.`
                    : `. Only ${MODE_LABELS[mode]} mode is enabled in this deployment.`}{' '}
                  Cached data is cleared, so {MODE_LABELS[mode].toLowerCase()} and{' '}
                  {otherMode ? MODE_LABELS[otherMode].toLowerCase() : 'other'} data never mix.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => void onSwitchMode()}>
                  Sign out and switch
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
