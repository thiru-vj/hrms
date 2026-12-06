'use client';

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
  IconButton,
  ScrollArea,
  ScrollBar,
  Separator,
  VisuallyHidden,
  toast,
} from '@hrms/ui-web';
import { CalendarPlus, Download, FileText, Settings, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { routes } from '@/lib/routes';
import { GallerySection, Specimen } from './GalleryLayout';

const DEPARTMENTS = Array.from({ length: 24 }, (_, index) => `Department ${String(index + 1)}`);
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function CommandItems({ onRun }: { onRun: (label: string) => void }) {
  return (
    <>
      <CommandInput placeholder="Type a command…" />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Create">
          <CommandItem
            onSelect={() => {
              onRun('New employee');
            }}
          >
            <UserPlus aria-hidden />
            New employee
            <CommandShortcut>N E</CommandShortcut>
          </CommandItem>
          <CommandItem
            onSelect={() => {
              onRun('Apply for leave');
            }}
          >
            <CalendarPlus aria-hidden />
            Apply for leave
            <CommandShortcut>N L</CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Reports">
          <CommandItem
            onSelect={() => {
              onRun('Headcount report');
            }}
          >
            <FileText aria-hidden />
            Headcount report
          </CommandItem>
          <CommandItem disabled>
            <Settings aria-hidden />
            Payroll export (disabled)
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </>
  );
}

export function LayoutSection() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const run = (label: string) => {
    toast(`Command: ${label}`);
  };

  return (
    <GallerySection id="layout" title="Layout and navigation">
      <Specimen title="Separator" components="Separator orientation=horizontal | vertical">
        <div className="space-y-3">
          <p className="text-foreground text-sm font-medium">Leave policy</p>
          <Separator />
          <div className="text-muted-foreground flex h-5 items-center gap-3 text-sm">
            <span>Annual</span>
            <Separator orientation="vertical" />
            <span>Sick</span>
            <Separator orientation="vertical" />
            <span>Unpaid</span>
          </div>
        </div>
      </Specimen>

      <Specimen
        title="Breadcrumb"
        components="Breadcrumb · BreadcrumbList · BreadcrumbItem · BreadcrumbLink · BreadcrumbPage · BreadcrumbSeparator · BreadcrumbEllipsis"
      >
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={routes.dashboard}>Dashboard</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbEllipsis />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={routes.employees.list}>Employees</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Ada Lovelace</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Specimen>

      <Specimen title="Scroll area" components="ScrollArea · ScrollBar orientation=horizontal">
        <div className="space-y-4">
          <ScrollArea className="border-border h-40 rounded-md border">
            <ul className="p-3">
              {DEPARTMENTS.map((department) => (
                <li
                  key={department}
                  className="text-foreground border-border border-b py-1.5 text-sm last:border-0"
                >
                  {department}
                </li>
              ))}
            </ul>
          </ScrollArea>
          <ScrollArea className="border-border w-full rounded-md border whitespace-nowrap">
            <div className="flex w-max gap-3 p-3">
              {MONTHS.map((month) => (
                <div
                  key={month}
                  className="bg-elevated text-foreground flex h-16 w-28 items-center justify-center rounded-md text-sm"
                >
                  {month}
                </div>
              ))}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
      </Specimen>

      <Specimen title="Visually hidden" components="VisuallyHidden">
        <div className="flex items-center gap-3">
          <IconButton variant="outline" aria-label="Download payslip">
            <Download aria-hidden />
          </IconButton>
          <Button variant="outline">
            <Download aria-hidden />
            Export
            <VisuallyHidden> leave balances as CSV</VisuallyHidden>
          </Button>
          <p className="text-muted-foreground text-sm">
            The second button reads “Export leave balances as CSV”.
          </p>
        </div>
      </Specimen>

      <Specimen
        title="Command"
        components="Command · CommandInput · CommandList · CommandEmpty · CommandGroup · CommandItem · CommandSeparator · CommandShortcut · CommandDialog"
        wide
      >
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
          <Command className="border-border rounded-md border">
            <CommandItems onRun={run} />
          </Command>
          <Button
            variant="outline"
            onClick={() => {
              setPaletteOpen(true);
            }}
          >
            Open CommandDialog
          </Button>
        </div>
        <CommandDialog open={paletteOpen} onOpenChange={setPaletteOpen}>
          <CommandItems
            onRun={(label) => {
              setPaletteOpen(false);
              run(label);
            }}
          />
        </CommandDialog>
      </Specimen>
    </GallerySection>
  );
}
