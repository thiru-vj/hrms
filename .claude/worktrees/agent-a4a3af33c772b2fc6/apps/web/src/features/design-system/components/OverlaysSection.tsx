'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  IconButton,
  Input,
  Label,
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
} from '@hrms/ui-web';
import { ChevronDown, Copy, Info, Pencil, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { GallerySection, Specimen } from './GalleryLayout';

function DropdownDemo() {
  const [showInactive, setShowInactive] = useState(false);
  const [showCodes, setShowCodes] = useState(true);
  const [density, setDensity] = useState('comfortable');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          Actions
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="start">
        <DropdownMenuLabel>Employee</DropdownMenuLabel>
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <Pencil aria-hidden />
            Edit
            <DropdownMenuShortcut>E</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem>
            <Copy aria-hidden />
            Copy code
            <DropdownMenuShortcut>Ctrl C</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Assign to</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Platform</DropdownMenuItem>
              <DropdownMenuItem>Product</DropdownMenuItem>
              <DropdownMenuItem disabled>Legal (archived)</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>View</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked={showInactive} onCheckedChange={setShowInactive}>
          Show inactive
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked={showCodes} onCheckedChange={setShowCodes}>
          Show employee codes
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={density} onValueChange={setDensity}>
          <DropdownMenuRadioItem value="comfortable">Comfortable</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="compact">Compact</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <Trash2 aria-hidden />
          Deactivate
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function OverlaysSection() {
  return (
    <GallerySection
      id="overlays"
      title="Overlays and feedback"
      description="Portalled content stacks above open dialogs; every overlay traps focus and closes with Escape."
    >
      <Specimen
        title="Dialog"
        components="Dialog · DialogTrigger · DialogContent · DialogHeader · DialogTitle · DialogDescription · DialogFooter · DialogClose"
      >
        <Dialog>
          <DialogTrigger asChild>
            <Button>Edit department</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit department</DialogTitle>
              <DialogDescription>Changes apply to every member immediately.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="dialog-department-name">Name</Label>
              <Input id="dialog-department-name" defaultValue="Platform" />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button
                  onClick={() => {
                    toast.success('Department saved');
                  }}
                >
                  Save
                </Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Specimen>

      <Specimen
        title="Alert dialog"
        components="AlertDialog · AlertDialogTrigger · AlertDialogContent · AlertDialogHeader · AlertDialogTitle · AlertDialogDescription · AlertDialogFooter · AlertDialogCancel · AlertDialogAction"
      >
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive">Deactivate employee</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Deactivate Ada Lovelace?</AlertDialogTitle>
              <AlertDialogDescription>
                They lose access at once. Pending requests are cancelled.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  toast.error('Employee deactivated');
                }}
              >
                Deactivate
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Specimen>

      <Specimen
        title="Sheet"
        components="Sheet · SheetTrigger · SheetContent side=… · SheetHeader · SheetTitle · SheetDescription · SheetFooter · SheetClose"
      >
        <div className="flex flex-wrap gap-2">
          {(['right', 'left', 'bottom'] as const).map((side) => (
            <Sheet key={side}>
              <SheetTrigger asChild>
                <Button variant="outline">Open {side}</Button>
              </SheetTrigger>
              <SheetContent side={side}>
                <SheetHeader>
                  <SheetTitle>Request correction</SheetTitle>
                  <SheetDescription>Form drawer pattern ({side} sheet).</SheetDescription>
                </SheetHeader>
                <div className="grid gap-2 px-4">
                  <Label htmlFor={`sheet-reason-${side}`}>Reason</Label>
                  <Textarea id={`sheet-reason-${side}`} rows={3} />
                </div>
                <SheetFooter>
                  <SheetClose asChild>
                    <Button>Submit</Button>
                  </SheetClose>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          ))}
        </div>
      </Specimen>

      <Specimen
        title="Popover"
        components="Popover · PopoverTrigger · PopoverContent · PopoverAnchor · PopoverClose"
      >
        <Popover>
          <PopoverAnchor asChild>
            <div className="border-border flex items-center justify-between gap-3 rounded-md border border-dashed p-3">
              <span className="text-muted-foreground text-sm">The anchor positions the panel.</span>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  Details
                </Button>
              </PopoverTrigger>
            </div>
          </PopoverAnchor>
          <PopoverContent className="w-72">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-foreground font-medium">Annual leave</p>
                <p className="text-muted-foreground text-sm">
                  24 days per year, accrued monthly. Up to 5 days carry over.
                </p>
              </div>
              <PopoverClose asChild>
                <IconButton size="sm" aria-label="Close">
                  <X aria-hidden />
                </IconButton>
              </PopoverClose>
            </div>
          </PopoverContent>
        </Popover>
      </Specimen>

      <Specimen
        title="Tooltip"
        components="Tooltip · TooltipTrigger · TooltipContent (TooltipProvider at the root)"
      >
        <div className="flex flex-wrap items-center gap-3">
          {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
            <Tooltip key={side}>
              <TooltipTrigger asChild>
                <IconButton variant="outline" aria-label={`Tooltip on ${side}`}>
                  <Info aria-hidden />
                </IconButton>
              </TooltipTrigger>
              <TooltipContent side={side}>Tooltip on {side}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      </Specimen>

      <Specimen
        title="Dropdown menu"
        components="DropdownMenu · Trigger · Content · Label · Group · Item · Shortcut · Separator · CheckboxItem · RadioGroup · RadioItem · Sub · SubTrigger · SubContent"
      >
        <DropdownDemo />
      </Specimen>

      <Specimen title="Toast" components="toast() · Toaster (mounted once in RootProviders)" wide>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              toast('Leave request submitted', { description: 'Your manager has been notified.' });
            }}
          >
            Default
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              toast.success('Request approved');
            }}
          >
            Success
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              toast.warning('Balance is running low');
            }}
          >
            Warning
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              toast.error('Could not save', { description: 'Reference: 7f3c-21' });
            }}
          >
            Error
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              toast.info('Holiday calendar updated');
            }}
          >
            Info
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              toast('Employee deactivated', {
                action: {
                  label: 'Undo',
                  onClick: () => {
                    toast.success('Restored');
                  },
                },
              });
            }}
          >
            With action
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              toast.promise(new Promise<void>((resolve) => setTimeout(resolve, 1500)), {
                loading: 'Generating report…',
                success: 'Report ready',
                error: 'Report failed',
              });
            }}
          >
            Promise
          </Button>
        </div>
      </Specimen>
    </GallerySection>
  );
}
