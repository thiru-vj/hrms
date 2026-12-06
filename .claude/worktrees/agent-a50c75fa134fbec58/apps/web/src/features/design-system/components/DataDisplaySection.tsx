'use client';

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  Progress,
  Skeleton,
  StatusBadge,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  badgeVariants,
  getInitials,
} from '@hrms/ui-web';
import type { BadgeTone, StatusBadgeProps } from '@hrms/ui-web';
import { Ban, CircleCheck, CircleX, Clock, Info, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { routes } from '@/lib/routes';
import { GallerySection, Specimen } from './GalleryLayout';

const TONES: readonly BadgeTone[] = ['neutral', 'primary', 'success', 'warning', 'danger', 'muted'];

/** Example status mapping (the real one lives in the feature layer, doc 09 §3). */
const STATUS = {
  approved: { tone: 'success', label: 'Approved', icon: CircleCheck },
  pending: { tone: 'warning', label: 'Pending', icon: Clock },
  rejected: { tone: 'danger', label: 'Rejected', icon: CircleX },
  cancelled: { tone: 'muted', label: 'Cancelled', icon: Ban },
  info: { tone: 'primary', label: 'Info', icon: Info },
} satisfies Record<string, Pick<StatusBadgeProps, 'tone' | 'label' | 'icon'>>;

const STATUSES = Object.values(STATUS);

const PEOPLE = ['Ada Lovelace', 'Grace Brewster Murray Hopper', 'cher', ''] as const;

const REQUESTS = [
  { id: 'LR-0193', name: 'Ada Lovelace', type: 'Annual', days: 3, status: STATUS.approved },
  { id: 'LR-0194', name: 'Grace Hopper', type: 'Sick', days: 1, status: STATUS.pending },
  { id: 'LR-0195', name: 'Alan Turing', type: 'Unpaid', days: 5, status: STATUS.rejected },
  { id: 'LR-0196', name: 'Katherine Johnson', type: 'Annual', days: 2, status: STATUS.cancelled },
] as const;

const TOTAL_PAGES = 10;

function PaginationDemo() {
  const [page, setPage] = useState(1);
  const visible = [page - 1, page, page + 1].filter((n) => n >= 1 && n <= TOTAL_PAGES);
  const go = (next: number) => (event: { preventDefault: () => void }) => {
    event.preventDefault();
    setPage(Math.min(TOTAL_PAGES, Math.max(1, next)));
  };

  return (
    <div className="space-y-3">
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#data-display" onClick={go(page - 1)} />
          </PaginationItem>
          {visible[0] !== undefined && visible[0] > 1 ? (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          ) : null}
          {visible.map((n) => (
            <PaginationItem key={n}>
              <PaginationLink asChild isActive={n === page}>
                <button type="button" onClick={go(n)}>
                  {n}
                </button>
              </PaginationLink>
            </PaginationItem>
          ))}
          {visible.at(-1) !== undefined && (visible.at(-1) ?? 0) < TOTAL_PAGES ? (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          ) : null}
          <PaginationItem>
            <PaginationNext href="#data-display" onClick={go(page + 1)} />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
      <p className="text-muted-foreground text-center text-sm">
        Page {page} of {TOTAL_PAGES}
      </p>
    </div>
  );
}

export function DataDisplaySection() {
  return (
    <GallerySection
      id="data-display"
      title="Data display"
      description="Badges pair a soft background with strong text (AA in both themes); statuses always carry text and an icon."
    >
      <Specimen title="Badges" components="Badge tone=… · badgeVariants()">
        <div className="flex flex-wrap items-center gap-2">
          {TONES.map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
          <Link href={routes.approvals} className={badgeVariants({ tone: 'primary' })}>
            Link badge
          </Link>
        </div>
      </Specimen>

      <Specimen title="Status badges" components="StatusBadge tone · label · icon">
        <div className="flex flex-wrap items-center gap-2">
          {STATUSES.map((status) => (
            <StatusBadge key={status.label} {...status} />
          ))}
        </div>
      </Specimen>

      <Specimen title="Avatars" components="Avatar · AvatarImage · AvatarFallback · getInitials()">
        <div className="flex flex-wrap items-center gap-4">
          {PEOPLE.map((name) => (
            <div key={name || 'empty'} className="flex flex-col items-center gap-1.5">
              <Avatar>
                <AvatarFallback name={name} />
              </Avatar>
              <span className="text-muted-foreground font-mono text-xs">
                {JSON.stringify(name)} → {getInitials(name)}
              </span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-1.5">
            <Avatar className="size-12">
              {/* A missing image falls back to the initials. */}
              <AvatarImage src="/missing-avatar.png" alt="Alan Turing" />
              <AvatarFallback name="Alan Turing" />
            </Avatar>
            <span className="text-muted-foreground font-mono text-xs">image fallback</span>
          </div>
        </div>
      </Specimen>

      <Card>
        <CardHeader>
          <CardTitle>Card</CardTitle>
          <CardDescription>CardHeader · CardTitle · CardDescription · CardAction</CardDescription>
          <CardAction>
            <Button variant="ghost" size="icon" aria-label="More actions">
              <MoreHorizontal aria-hidden />
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-foreground text-3xl font-semibold">18 / 24</p>
          <p className="text-muted-foreground text-sm">
            Annual leave days remaining (CardContent).
          </p>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button variant="outline" size="sm">
            History
          </Button>
          <Button size="sm">Apply</Button>
        </CardFooter>
      </Card>

      <Specimen
        title="Table"
        components="Table · TableCaption · TableHeader · TableBody · TableFooter · TableRow · TableHead · TableCell"
        wide
      >
        <Table>
          <TableCaption>Recent leave requests.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Request</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Days</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {REQUESTS.map((request) => (
              <TableRow key={request.id}>
                <TableCell className="font-mono text-xs">{request.id}</TableCell>
                <TableCell>{request.name}</TableCell>
                <TableCell>{request.type}</TableCell>
                <TableCell className="text-right tabular-nums">{request.days}</TableCell>
                <TableCell>
                  <StatusBadge {...request.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={3}>Total</TableCell>
              <TableCell className="text-right tabular-nums">
                {REQUESTS.reduce((sum, request) => sum + request.days, 0)}
              </TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      </Specimen>

      <Specimen title="Tabs" components="Tabs · TabsList · TabsTrigger · TabsContent">
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="leave">Leave</TabsTrigger>
            <TabsTrigger value="documents" disabled>
              Documents
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="text-muted-foreground pt-3 text-sm">
            Personal details, job and reporting line.
          </TabsContent>
          <TabsContent value="leave" className="text-muted-foreground pt-3 text-sm">
            Balances and recent requests.
          </TabsContent>
        </Tabs>
      </Specimen>

      <Specimen title="Skeleton" components="Skeleton">
        <div className="flex items-center gap-4" aria-hidden>
          <Skeleton className="size-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <Skeleton className="mt-4 h-24 w-full" aria-hidden />
      </Specimen>

      <Specimen title="Progress" components="Progress tone=primary | success | warning | danger">
        <div className="space-y-4">
          <Progress value={72} aria-label="Primary progress" />
          <Progress value={100} tone="success" aria-label="Success progress" />
          <Progress value={45} tone="warning" aria-label="Warning progress" />
          <Progress value={15} tone="danger" aria-label="Danger progress" />
        </div>
      </Specimen>

      <Specimen
        title="Pagination"
        components="Pagination · PaginationContent · PaginationItem · PaginationLink · PaginationPrevious · PaginationNext · PaginationEllipsis"
      >
        <PaginationDemo />
      </Specimen>
    </GallerySection>
  );
}
