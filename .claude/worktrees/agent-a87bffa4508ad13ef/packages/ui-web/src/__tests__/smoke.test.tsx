import { render } from '@testing-library/react';
import { CircleCheck } from 'lucide-react';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import * as ui from '../index';

const {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  Calendar,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  Combobox,
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
  DatePicker,
  DateRangePicker,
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
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  IconButton,
  Input,
  Label,
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  Progress,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  ScrollBar,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Separator,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
  Spinner,
  StatusBadge,
  Switch,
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
  Textarea,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  VisuallyHidden,
} = ui;

function FormExample() {
  const form = useForm<{ name: string }>({ defaultValues: { name: '' } });
  return (
    <Form {...form}>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Name</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormDescription>Help</FormDescription>
            <FormMessage>Hint</FormMessage>
          </FormItem>
        )}
      />
    </Form>
  );
}

const dialog = () => (
  <Dialog defaultOpen>
    <DialogTrigger>Open</DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Description</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose>Done</DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

const alertDialog = () => (
  <AlertDialog defaultOpen>
    <AlertDialogTrigger>Delete</AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Sure?</AlertDialogTitle>
        <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive">Delete</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

const sheet = () => (
  <Sheet defaultOpen>
    <SheetTrigger>Menu</SheetTrigger>
    <SheetContent side="left">
      <SheetHeader>
        <SheetTitle>Navigation</SheetTitle>
        <SheetDescription>Pages</SheetDescription>
      </SheetHeader>
      <SheetFooter>
        <SheetClose>Done</SheetClose>
      </SheetFooter>
    </SheetContent>
  </Sheet>
);

const select = () => (
  <Select defaultOpen defaultValue="a">
    <SelectTrigger aria-label="Choice">
      <SelectValue placeholder="Pick" />
    </SelectTrigger>
    <SelectContent>
      <SelectGroup>
        <SelectLabel>Group</SelectLabel>
        <SelectItem value="a">A</SelectItem>
        <SelectSeparator />
        <SelectItem value="b">B</SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
);

const popover = () => (
  <Popover defaultOpen>
    <PopoverAnchor />
    <PopoverTrigger>Info</PopoverTrigger>
    <PopoverContent>
      Body <PopoverClose>x</PopoverClose>
    </PopoverContent>
  </Popover>
);

const tooltip = () => (
  <TooltipProvider>
    <Tooltip defaultOpen>
      <TooltipTrigger>Hover</TooltipTrigger>
      <TooltipContent>Tip</TooltipContent>
    </Tooltip>
  </TooltipProvider>
);

const dropdown = () => (
  <DropdownMenu defaultOpen>
    <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
    <DropdownMenuContent>
      <DropdownMenuLabel>Account</DropdownMenuLabel>
      <DropdownMenuGroup>
        <DropdownMenuItem>
          Profile <DropdownMenuShortcut>⌘P</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem checked>Compact</DropdownMenuCheckboxItem>
      <DropdownMenuRadioGroup value="light">
        <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
      <DropdownMenuSub open>
        <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuItem>Nested</DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </DropdownMenuContent>
  </DropdownMenu>
);

const command = () => (
  <Command>
    <CommandInput placeholder="Search" />
    <CommandList>
      <CommandEmpty>None</CommandEmpty>
      <CommandGroup heading="Pages">
        <CommandItem>
          Employees <CommandShortcut>⌘E</CommandShortcut>
        </CommandItem>
      </CommandGroup>
      <CommandSeparator />
    </CommandList>
  </Command>
);

const card = () => (
  <Card>
    <CardHeader>
      <CardTitle>Title</CardTitle>
      <CardDescription>Description</CardDescription>
      <CardAction>Action</CardAction>
    </CardHeader>
    <CardContent>Content</CardContent>
    <CardFooter>Footer</CardFooter>
  </Card>
);

const table = () => (
  <Table>
    <TableCaption>Caption</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Name</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow>
        <TableCell>Ada</TableCell>
      </TableRow>
    </TableBody>
    <TableFooter>
      <TableRow>
        <TableCell>Total</TableCell>
      </TableRow>
    </TableFooter>
  </Table>
);

const tabs = () => (
  <Tabs defaultValue="a">
    <TabsList>
      <TabsTrigger value="a">A</TabsTrigger>
      <TabsTrigger value="b">B</TabsTrigger>
    </TabsList>
    <TabsContent value="a">Panel A</TabsContent>
  </Tabs>
);

const pagination = () => (
  <Pagination>
    <PaginationContent>
      <PaginationItem>
        <PaginationPrevious href="?page=1" />
      </PaginationItem>
      <PaginationItem>
        <PaginationLink href="?page=2" isActive>
          2
        </PaginationLink>
      </PaginationItem>
      <PaginationItem>
        <PaginationEllipsis />
      </PaginationItem>
      <PaginationItem>
        <PaginationNext href="?page=3" />
      </PaginationItem>
    </PaginationContent>
  </Pagination>
);

const breadcrumb = () => (
  <Breadcrumb>
    <BreadcrumbList>
      <BreadcrumbItem>
        <BreadcrumbLink href="/">Home</BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator />
      <BreadcrumbItem>
        <BreadcrumbEllipsis />
      </BreadcrumbItem>
      <BreadcrumbSeparator />
      <BreadcrumbItem>
        <BreadcrumbPage>Employees</BreadcrumbPage>
      </BreadcrumbItem>
    </BreadcrumbList>
  </Breadcrumb>
);

const avatar = () => (
  <Avatar>
    <AvatarImage src="/a.png" alt="Ada" />
    <AvatarFallback name="Ada Lovelace" />
  </Avatar>
);

const radio = () => (
  <RadioGroup defaultValue="a" aria-label="Choice">
    <RadioGroupItem value="a" aria-label="A" />
  </RadioGroup>
);

const scrollArea = () => (
  <ScrollArea className="h-20">
    Content
    <ScrollBar orientation="horizontal" />
  </ScrollArea>
);

/** One render per exported component; composite parts share their parent's example. */
const examples: Record<string, () => ReactElement> = {
  Button: () => <Button>Go</Button>,
  IconButton: () => <IconButton aria-label="Close">x</IconButton>,
  Input: () => <Input aria-label="Name" />,
  Textarea: () => <Textarea aria-label="Notes" />,
  Label: () => <Label>Label</Label>,
  Combobox: () => (
    <Combobox aria-label="Dept" options={[{ value: 'hr', label: 'HR' }]} value="hr" />
  ),
  Checkbox: () => <Checkbox aria-label="Agree" defaultChecked />,
  Switch: () => <Switch aria-label="On" defaultChecked />,
  Calendar: () => <Calendar mode="single" selected={new Date(2026, 0, 15)} />,
  DatePicker: () => <DatePicker aria-label="Date" value={new Date(2026, 0, 15)} />,
  DateRangePicker: () => (
    <DateRangePicker
      aria-label="Range"
      value={{ from: new Date(2026, 0, 1), to: new Date(2026, 0, 5) }}
    />
  ),
  Badge: () => <Badge tone="success">Ok</Badge>,
  StatusBadge: () => <StatusBadge tone="danger" label="Rejected" icon={CircleCheck} />,
  Skeleton: () => <Skeleton className="h-4" />,
  Progress: () => <Progress value={40} aria-label="Progress" />,
  Separator: () => <Separator />,
  Spinner: () => <Spinner />,
  VisuallyHidden: () => <VisuallyHidden>Hidden</VisuallyHidden>,
  Toaster: () => <Toaster />,
  CommandDialog: () => (
    <CommandDialog open>
      <CommandInput />
      <CommandList>
        <CommandItem>Item</CommandItem>
      </CommandList>
    </CommandDialog>
  ),
  ...Object.fromEntries(
    (
      [
        [
          dialog,
          [
            'Dialog',
            'DialogTrigger',
            'DialogContent',
            'DialogHeader',
            'DialogTitle',
            'DialogDescription',
            'DialogFooter',
            'DialogClose',
            'DialogOverlay',
            'DialogPortal',
          ],
        ],
        [
          alertDialog,
          [
            'AlertDialog',
            'AlertDialogTrigger',
            'AlertDialogContent',
            'AlertDialogHeader',
            'AlertDialogTitle',
            'AlertDialogDescription',
            'AlertDialogFooter',
            'AlertDialogCancel',
            'AlertDialogAction',
            'AlertDialogOverlay',
            'AlertDialogPortal',
          ],
        ],
        [
          sheet,
          [
            'Sheet',
            'SheetTrigger',
            'SheetContent',
            'SheetHeader',
            'SheetTitle',
            'SheetDescription',
            'SheetFooter',
            'SheetClose',
            'SheetOverlay',
            'SheetPortal',
          ],
        ],
        [
          select,
          [
            'Select',
            'SelectTrigger',
            'SelectValue',
            'SelectContent',
            'SelectGroup',
            'SelectLabel',
            'SelectItem',
            'SelectSeparator',
          ],
        ],
        [popover, ['Popover', 'PopoverAnchor', 'PopoverTrigger', 'PopoverContent', 'PopoverClose']],
        [tooltip, ['TooltipProvider', 'Tooltip', 'TooltipTrigger', 'TooltipContent']],
        [
          dropdown,
          [
            'DropdownMenu',
            'DropdownMenuTrigger',
            'DropdownMenuContent',
            'DropdownMenuLabel',
            'DropdownMenuGroup',
            'DropdownMenuItem',
            'DropdownMenuShortcut',
            'DropdownMenuSeparator',
            'DropdownMenuCheckboxItem',
            'DropdownMenuRadioGroup',
            'DropdownMenuRadioItem',
            'DropdownMenuSub',
            'DropdownMenuSubTrigger',
            'DropdownMenuSubContent',
            'DropdownMenuPortal',
          ],
        ],
        [
          command,
          [
            'Command',
            'CommandInput',
            'CommandList',
            'CommandEmpty',
            'CommandGroup',
            'CommandItem',
            'CommandShortcut',
            'CommandSeparator',
          ],
        ],
        [
          card,
          [
            'Card',
            'CardHeader',
            'CardTitle',
            'CardDescription',
            'CardAction',
            'CardContent',
            'CardFooter',
          ],
        ],
        [
          table,
          [
            'Table',
            'TableCaption',
            'TableHeader',
            'TableBody',
            'TableFooter',
            'TableRow',
            'TableHead',
            'TableCell',
          ],
        ],
        [tabs, ['Tabs', 'TabsList', 'TabsTrigger', 'TabsContent']],
        [
          pagination,
          [
            'Pagination',
            'PaginationContent',
            'PaginationItem',
            'PaginationLink',
            'PaginationPrevious',
            'PaginationNext',
            'PaginationEllipsis',
          ],
        ],
        [
          breadcrumb,
          [
            'Breadcrumb',
            'BreadcrumbList',
            'BreadcrumbItem',
            'BreadcrumbLink',
            'BreadcrumbPage',
            'BreadcrumbSeparator',
            'BreadcrumbEllipsis',
          ],
        ],
        [avatar, ['Avatar', 'AvatarImage', 'AvatarFallback']],
        [radio, ['RadioGroup', 'RadioGroupItem']],
        [scrollArea, ['ScrollArea', 'ScrollBar']],
        [
          () => <FormExample />,
          [
            'Form',
            'FormField',
            'FormItem',
            'FormLabel',
            'FormControl',
            'FormDescription',
            'FormMessage',
          ],
        ],
      ] as const
    ).flatMap(([example, names]) => names.map((name) => [name, example])),
  ),
};

/** Exports that are not components (helpers, variant builders, the toast function). */
const nonComponents = new Set([
  'cn',
  'buttonVariants',
  'badgeVariants',
  'getInitials',
  'toast',
  'useFormField',
]);

describe('@hrms/ui-web exports', () => {
  it('every exported component has a smoke example', () => {
    const components = Object.keys(ui).filter((name) => !nonComponents.has(name));
    const missing = components.filter((name) => !(name in examples));
    expect(missing).toEqual([]);
  });

  it.each(Object.entries(examples))('%s renders', (_name, example) => {
    const { baseElement } = render(example());
    expect(baseElement.firstChild).not.toBeNull();
  });

  it('getInitials builds avatar initials', () => {
    expect(ui.getInitials('Ada Lovelace')).toBe('AL');
    expect(ui.getInitials('Jean Paul Sartre')).toBe('JS');
    expect(ui.getInitials('cher')).toBe('C');
    expect(ui.getInitials('  ')).toBe('?');
  });

  it('cn merges token classes without dropping unrelated ones', () => {
    expect(ui.cn('text-base text-primary-foreground', 'text-sm')).toBe(
      'text-primary-foreground text-sm',
    );
    expect(ui.cn('shadow-sm', 'shadow-md')).toBe('shadow-md');
    expect(ui.cn('rounded-md', 'rounded-lg')).toBe('rounded-lg');
  });
});
