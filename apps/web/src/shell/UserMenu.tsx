'use client';

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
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
} from '@hrms/ui-web';
import { ArrowLeftRight, LogOut, Palette, RotateCcw, UserRound } from 'lucide-react';
import Link from 'next/link';
import type { DataMode } from '@/config/env';
import { routes } from '@/lib/routes';
import { ThemeRadioItems } from './ThemeToggle';

export interface UserMenuUser {
  name: string;
  /** Secondary line under the name (email or role). */
  detail?: string;
  avatarUrl?: string;
}

export interface UserMenuProps {
  user: UserMenuUser;
  mode: DataMode;
  className?: string;
}

/**
 * Avatar button with the account menu. Session actions (switch mode, reset demo data,
 * log out) are disabled until the session exists.
 */
export function UserMenu({ user, mode, className }: UserMenuProps) {
  return (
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
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="text-foreground truncate font-medium">{user.name}</span>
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
          {/* TODO(B10): logout + clear cache + back to the login mode selector (doc 11 §8). */}
          <DropdownMenuItem disabled>
            <ArrowLeftRight aria-hidden />
            Switch mode
          </DropdownMenuItem>
          {mode === 'demo' ? (
            // TODO(B10): reset the demo database (mock adapter) behind a ConfirmDialog.
            <DropdownMenuItem disabled>
              <RotateCcw aria-hidden />
              Reset demo data
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {/* TODO(B10): session logout. */}
        <DropdownMenuItem disabled>
          <LogOut aria-hidden />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
