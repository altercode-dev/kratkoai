# Frontend Development Trends & Best Practices 2025-2026
## Comprehensive Technical Report for SaaS Dashboard Development

---

## 1. Next.js 15 — App Router

**Current Version:** Next.js 15.3 (stable), React 19 RC integrated  
**Release Date:** Next.js 15.0 — October 21, 2024; 15.3 — Q2 2025

### Key Features & Improvements

| Feature | Details |
|---------|---------|
| **React 19 Integration** | App Router uses React 19; Pages Router gets React 18 backwards compat |
| **Caching Defaults Changed** | GET Route Handlers + Client Router Cache → **uncached by default** (was cached) |
| **Turbopack** | Rust-based bundler, 10x faster than Webpack, default in dev |
| **Server Actions Security** | Unguessable action IDs, dead code elimination for unused actions |
| **Partial Prerendering (PPR)** | Static shell + dynamic streaming in same route |
| **Bundling External Packages** | Stable config for `serverExternalPackages` and `optimizePackageImports` |
| **next.config TypeScript** | `next.config.ts` supported natively |

### Core Patterns

#### Server Components (Default — No Directive Needed)
```tsx
// app/dashboard/page.tsx — Server Component by default
import { db } from '@/lib/db'

export default async function DashboardPage() {
  const metrics = await db.query('SELECT ...') // Direct DB access!
  return <DashboardShell metrics={metrics} />
}
```

#### Server Actions (Replace API Routes for Mutations)
```tsx
// app/actions.ts
'use server'

import { revalidatePath } from 'next/cache'

export async function createProject(formData: FormData) {
  const name = formData.get('name') as string
  await db.insert(projects).values({ name })
  revalidatePath('/dashboard/projects')
}
```

#### Parallel Routes (@slot) — Dashboard Pattern
```
app/dashboard/
  @analytics/
    page.tsx          # Independent analytics panel
    loading.tsx       # Loading skeleton for analytics
  @notifications/
    page.tsx          # Independent notifications panel
    loading.tsx
  layout.tsx          # Combines both slots
  page.tsx            # Main dashboard content
```

```tsx
// app/dashboard/layout.tsx
export default function DashboardLayout({
  children, analytics, notifications,
}: {
  children: React.ReactNode
  analytics: React.ReactNode
  notifications: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-3 gap-4">
      <div className="col-span-2">{children}</div>
      <div className="space-y-4">
        {analytics}
        {notifications}
      </div>
    </div>
  )
}
```

#### Intercepting Routes (Modal-as-Page)
```
app/dashboard/
  (.)projects/
    [id]/
      page.tsx        # Shows as modal over /dashboard/projects
  projects/
    [id]/
      page.tsx        # Full page on direct navigation
```

#### Streaming with Suspense
```tsx
// app/dashboard/page.tsx
import { Suspense } from 'react'

export default function Dashboard() {
  return (
    <div>
      <DashboardShell />
      <Suspense fallback={<ChartSkeleton />}>
        <AnalyticsChart />  {/* Streams in when ready */}
      </Suspense>
      <Suspense fallback={<TableSkeleton />}>
        <RecentProjects />   {/* Loads independently */}
      </Suspense>
    </div>
  )
}
```

### Recommended Project Structure
```
src/
  app/
    (auth)/              # Route group: no layout shared with app
      login/page.tsx
      signup/page.tsx
    (dashboard)/         # Route group: app layout
      layout.tsx         # Sidebar + header shell
      @analytics/page.tsx
      @team/page.tsx
      page.tsx
      projects/
        page.tsx
        [id]/page.tsx
    api/                 # Route Handlers (only if needed)
    layout.tsx           # Root layout (ClerkProvider, etc.)
    globals.css
  components/
    ui/                  # shadcn/ui components
    dashboard/           # Domain-specific components
  lib/
    db.ts                # Database client
    utils.ts             # Shared utilities
    actions/             # Server Actions organized by domain
```

**Migration Complexity:** 4/5 (Pages Router → App Router requires fundamental architecture changes)

---

## 2. React 19

**Current Version:** React 19.0 (stable), React Compiler in beta  
**Release Date:** December 5, 2024

### Key Features & Improvements

| Feature | Details |
|---------|---------|
| `use()` Hook | Read promises AND context in render, can be called conditionally |
| `useActionState` | Replaces `useFormState`, manages action pending/response/error state |
| `useOptimistic` | Show instant feedback while mutations are in-flight |
| `useFormStatus` | Access parent form's pending state from child components |
| Actions API | Async functions with built-in pending/error handling |
| Refs as Props | `forwardRef` deprecated — pass `ref` directly as prop |
| Server Actions | Stable, work in both Server and Client Components |
| Document Metadata | `<title>`, `<meta>` in any component (no more `next/head`) |

### Code Patterns

#### The `use()` Hook — Read Promises in Render
```tsx
import { use } from 'react'

// Read a promise directly — suspends until resolved
function UserAvatar({ userPromise }: { userPromise: Promise<User> }) {
  const user = use(userPromise) // Suspends if not ready
  return <img src={user.avatar} alt={user.name} />
}
```

#### Actions + useActionState — Form with Server Mutation
```tsx
'use client'
import { useActionState } from 'react'

async function createTodo(prevState: any, formData: FormData) {
  const title = formData.get('title') as string
  const result = await createTodoAction({ title })
  if (result.error) return { error: result.error }
  revalidatePath('/todos')
  return { success: true }
}

export function TodoForm() {
  const [state, action, isPending] = useActionState(createTodo, null)

  return (
    <form action={action}>
      <input name="title" required />
      <button disabled={isPending}>
        {isPending ? 'Adding...' : 'Add Todo'}
      </button>
      {state?.error && <p className="text-red-500">{state.error}</p>}
    </form>
  )
}
```

#### useOptimistic — Instant UI Feedback
```tsx
'use client'
import { useOptimistic } from 'react'

function TodoList({ todos }: { todos: Todo[] }) {
  const [optimisticTodos, addOptimistic] = useOptimistic(
    todos,
    (state, newTodo: Todo) => [...state, { ...newTodo, pending: true }]
  )

  async function handleAdd(formData: FormData) {
    const title = formData.get('title') as string
    addOptimistic({ id: crypto.randomUUID(), title, pending: true })
    await createTodoAction({ title })
    // Optimistic state auto-reverts on completion
  }

  return (
    <ul>
      {optimisticTodos.map(todo => (
        <li key={todo.id} style={{ opacity: todo.pending ? 0.6 : 1 }}>
          {todo.title}
        </li>
      ))}
    </ul>
  )
}
```

#### React Compiler — No More useMemo/useCallback
```tsx
// Before: Manual memoization
const MemoizedChild = React.memo(function Child({ data, onClick }) {
  return <button onClick={onClick}>{data.label}</button>
})

// After: React Compiler handles this automatically
function Child({ data, onClick }) {
  return <button onClick={onClick}>{data.label}</button>
}

// The compiler inserts useMemo/useCallback automatically at build time
// You can still use them as escape hatches for edge cases
```

#### Refs as Props — No More forwardRef
```tsx
// Before
const Input = React.forwardRef<HTMLInputElement, Props>((props, ref) => {
  return <input ref={ref} {...props} />
})

// After — ref is just a prop
function Input({ ref, ...props }: Props & { ref?: React.Ref<HTMLInputElement> }) {
  return <input ref={ref} {...props} />
}
```

### Migration Steps
```bash
# 1. Upgrade
pnpm add react@19 react-dom@19

# 2. Run codemods
npx codemod@latest react/19/migration-recipe

# 3. Replace useFormState → useActionState
# 4. Remove forwardRef — pass ref as prop
# 5. Replace manual optimistic state → useOptimistic()
```

**Migration Complexity:** 3/5 (API changes are mostly additive; compiler is opt-in)

---

## 3. Tailwind CSS v4

**Current Version:** v4.0 (stable)  
**Release Date:** January 22, 2025

### Key Features & Improvements

| Feature | Details |
|---------|---------|
| CSS-First Config | No more `tailwind.config.js` — configure in CSS via `@theme` |
| CSS Theme Variables | All design tokens exposed as native CSS variables automatically |
| `@starting-style` | Enter/exit transitions without JavaScript |
| `not-*` Variant | Style when element does NOT match a media/feature query |
| Performance | Oxide engine — 10x faster builds, 3x faster incremental |
| Container Queries | Built-in `@container` utilities |
| `field-sizing` | Auto-resize textareas and inputs |
| `color-scheme` | Native dark mode support via `color-scheme` property |

### CSS-First Configuration Pattern
```css
/* app/globals.css */
@import "tailwindcss";

@theme {
  /* Custom fonts */
  --font-display: "Inter", "sans-serif";
  --font-mono: "JetBrains Mono", monospace;

  /* Custom breakpoints */
  --breakpoint-3xl: 1920px;

  /* Custom colors — oklch for perceptual uniformity */
  --color-primary-50: oklch(0.97 0.02 250);
  --color-primary-100: oklch(0.93 0.04 250);
  --color-primary-500: oklch(0.55 0.20 250);
  --color-primary-600: oklch(0.48 0.22 250);

  /* Custom animations */
  --animate-fade-in: fade-in 0.3s ease-out;

  /* Custom easing */
  --ease-fluid: cubic-bezier(0.3, 0, 0, 1);
  --ease-snappy: cubic-bezier(0.2, 0, 0, 1);
}

@keyframes fade-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
```

### All Tokens Available as CSS Variables
```css
/* Access any theme value in custom CSS or inline styles */
.card {
  background: var(--color-primary-50);
  font-family: var(--font-display);
}
```

```tsx
// Use in inline styles or pass to animation libraries
<div style={{ color: 'var(--color-primary-500)' }}>
```

### Override Default Theme
```css
@theme {
  /* Replace ALL colors */
  --color-*: initial;
  --color-gray-50: #f8fafc;
  --color-gray-900: #0f172a;
}

@theme {
  /* Replace ALL spacing */
  --spacing-*: initial;
  --spacing-0: 0px;
  --spacing-1: 4px;
  --spacing-2: 8px;
  /* Custom spacing scale */
}
```

### Migration from Tailwind v3
```bash
# Auto-migration tool
npx @tailwindcss/upgrade

# What it does:
# 1. Converts tailwind.config.js → @theme in CSS
# 2. Migrates plugins to CSS-first equivalents
# 3. Updates class names with breaking changes
# 4. Converts content config
```

**Migration Complexity:** 2/5 (mostly automated; config file → CSS is straightforward)

---

## 4. shadcn/ui

**Current Version:** shadcn@4.11.0  
**Release Date:** June 8, 2026 (latest); v4.0 released late 2025

### What It Is
Not a component library — a **code distribution platform**. Components are copied into YOUR project under `components/ui/`, giving you full ownership and customization.

### Installation (Next.js)
```bash
# Initialize shadcn/ui in your project
npx shadcn@latest init

# Add individual components
npx shadcn@latest add button card input label dialog sheet

# Add all components
npx shadcn@latest add --all

# Add blocks (pre-built patterns)
npx shadcn@latest add login-03
```

### Key Dashboard Components
```bash
npx shadcn@latest add \
  sidebar navigation-menu \
  table card chart \
  button input dialog sheet \
  command dropdown-menu \
  avatar badge separator \
  form select checkbox \
  calendar date-picker \
  tabs accordion tooltip
```

### Component Import Pattern
```tsx
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export default function DashboardPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue</CardTitle>
        <CardDescription>Monthly revenue overview</CardDescription>
      </CardHeader>
      <CardContent>
        {/* ... */}
      </CardContent>
    </Card>
  )
}
```

### Sidebar Component (Production-Ready)
```tsx
// app/(dashboard)/layout.tsx
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"

export default function DashboardLayout({ children }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <main className="flex-1">
        <SidebarTrigger />
        {children}
      </main>
    </SidebarProvider>
  )
}
```

### Theming (CSS Variables)
```css
/* styles/globals.css — shadcn uses CSS variables for theming */
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --primary: 222.2 47.4% 11.2%;
  --primary-foreground: 210 40% 98%;
  --border: 214.3 31.8% 91.4%;
  --radius: 0.5rem;
}

.dark {
  --background: 222.2 84% 4.9%;
  --foreground: 210 40% 98%;
  --primary: 210 40% 98%;
  --primary-foreground: 222.2 47.4% 11.2%;
}
```

### Project Structure
```
src/
  components/
    ui/           # shadcn/ui components (owned, customizable)
    dashboard/    # Your custom components
  lib/
    utils.ts      # cn() helper and utilities
```

**Migration Complexity:** 1/5 (CLI scaffolding, copy-paste components, no vendor lock-in)

---

## 5. TanStack Query (React Query)

**Current Version:** v5.x (stable)  
**Latest Release:** June 2026  
**Weekly Downloads:** ~40M+

### Key Features

| Feature | Details |
|---------|---------|
| Server State Cache | Deduplication, background refetching, stale-while-revalidate |
| Polling | Configurable intervals, adaptive to query state |
| Infinite Queries | Cursor-based pagination with seamless UI |
| Mutations | Optimistic updates, rollback, invalidation |
| Suspense Integration | Native React 19 Suspense support |
| DevTools | Visual inspection of cache, queries, mutations |

### Core Patterns

#### Query + Mutation Pattern
```tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

// Fetch data
function ProjectsList() {
  const { data, isPending, error } = useQuery({
    queryKey: ['projects'],
    queryFn: () => fetch('/api/projects').then(r => r.json()),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })

  if (isPending) return <TableSkeleton />
  if (error) return <ErrorState error={error} />

  return (
    <Table>
      {data.projects.map(project => (
        <TableRow key={project.id}>{project.name}</TableRow>
      ))}
    </Table>
  )
}

// Mutate + invalidate cache
function CreateProjectButton() {
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })

  return (
    <Button onClick={() => mutation.mutate({ name: 'New Project' })}>
      {mutation.isPending ? 'Creating...' : 'Create Project'}
    </Button>
  )
}
```

#### Polling for Real-Time Dashboards
```tsx
// Poll every 5 seconds, stop when job completes
useQuery({
  queryKey: ['job-status', jobId],
  queryFn: () => fetchJobStatus(jobId),
  refetchInterval: (query) => {
    if (query.state.data?.status === 'complete') return false
    return 5_000
  },
  refetchIntervalInBackground: true, // Poll even when tab unfocused
})
```

#### Infinite Queries (Cursor Pagination)
```tsx
function InfiniteProjectList() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['projects'],
    queryFn: ({ pageParam }) => fetchProjects(pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    initialPageParam: undefined,
  })

  return (
    <div>
      {data?.pages.map(page =>
        page.projects.map(project => (
          <ProjectCard key={project.id} project={project} />
        ))
      )}
      {hasNextPage && (
        <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
          {isFetchingNextPage ? 'Loading...' : 'Load More'}
        </Button>
      )}
    </div>
  )
}
```

#### Optimistic Updates with Rollback
```tsx
const mutation = useMutation({
  mutationFn: updateTodo,
  onMutate: async (newTodo) => {
    await queryClient.cancelQueries({ queryKey: ['todos'] })
    const previousTodos = queryClient.getQueryData(['todos'])
    queryClient.setQueryData(['todos'], (old) =>
      old.map(t => t.id === newTodo.id ? { ...t, ...newTodo } : t)
    )
    return { previousTodos }
  },
  onError: (err, newTodo, context) => {
    queryClient.setQueryData(['todos'], context.previousTodos) // Rollback
  },
  onSettled: () => {
    queryClient.invalidateQueries({ queryKey: ['todos'] })
  },
})
```

### Provider Setup
```tsx
// app/providers.tsx
'use client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { useState } from 'react'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { staleTime: 60 * 1000 }, // 1 minute default
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools />
    </QueryClientProvider>
  )
}
```

**Migration Complexity:** 2/5 (additive; replaces manual fetch/useEffect patterns)

---

## 6. Zustand vs Jotai

### Comparison Matrix

| Dimension | Zustand v5 | Jotai v2 |
|-----------|------------|----------|
| **Bundle Size** | ~1 KB gzipped | ~3 KB gzipped |
| **Weekly Downloads** | 37M | 3.7M |
| **Mental Model** | External store, top-down | Atomic, bottom-up |
| **Re-renders** | Manual selector discipline | Automatic per-atom |
| **Async** | Manual fetch + set | Native Suspense |
| **DevTools** | Built-in (Redux DevTools) | Separate `jotai-devtools` |
| **Outside-React** | `useStore.getState()` | `createStore()` vanilla API |
| **Best For** | Global state, auth, feature flags | Derived state, forms, fine-grained |

### Zustand Pattern
```tsx
import { create } from 'zustand'

interface AppStore {
  sidebarOpen: boolean
  toggleSidebar: () => void
  theme: 'light' | 'dark'
  setTheme: (theme: 'light' | 'dark') => void
}

const useAppStore = create<AppStore>((set) => ({
  sidebarOpen: true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  theme: 'light',
  setTheme: (theme) => set({ theme }),
}))

// Use with selector for optimal re-renders
function Sidebar() {
  const isOpen = useAppStore((s) => s.sidebarOpen) // Only re-renders when isOpen changes
  return <Sidebar open={isOpen} />
}
```

### Jotai Pattern
```tsx
import { atom, useAtom, useAtomValue } from 'jotai'

// Primitive atoms
const filterAtom = atom('')
const sortAtom = atom<'asc' | 'desc'>('asc')

// Derived atom — auto-computes when inputs change
const filteredProjectsAtom = atom((get) => {
  const filter = get(filterAtom)
  const sort = get(sortAtom)
  return projects
    .filter(p => p.name.includes(filter))
    .sort((a, b) => sort === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name))
})

// Component subscribes to derived atom — only re-renders when result changes
function ProjectList() {
  const projects = useAtomValue(filteredProjectsAtom)
  return projects.map(p => <ProjectCard key={p.id} project={p} />)
}
```

### Recommendation for SaaS Dashboard
```
Use Zustand for:           Use Jotai for:
├── Auth session state     ├── Filter/sort combinations
├── Feature flags          ├── Form field dependencies
├── Sidebar/theme state    ├── Computed dashboard views
└── Global UI toggles      └── Fine-grained subscriptions
```

**Migration Complexity:** Zustand 1/5, Jotai 2/5

---

## 7. Clerk Authentication (Next.js SDK v6)

**Current Version:** @clerk/nextjs v6  
**Release Date:** October 22, 2024

### Key Changes in v6
| Change | Details |
|--------|---------|
| `auth()` is now async | `const session = await auth()` instead of sync |
| `clerkMiddleware()` replaces `authMiddleware()` | New helper with better DX |
| `auth.protect()` | Moved to `auth` export (not return value) |
| Static Rendering Default | `<ClerkProvider>` no longer forces dynamic rendering |
| Organization Sync | URL-based org activation via `organizationSyncOptions` |

### Installation
```bash
npm install @clerk/nextjs
```

### Middleware Setup
```ts
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/webhook(.*)',
])

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect() // Redirects to sign-in if not authenticated
  }
})

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
```

### Organization Switcher Component
```tsx
// app/(dashboard)/layout.tsx
import { ClerkProvider, OrganizationSwitcher, UserButton } from '@clerk/nextjs'
import { auth } from '@clerk/nextjs/server'

export default async function DashboardLayout({ children }) {
  const session = await auth()

  return (
    <ClerkProvider>
      <nav>
        <OrganizationSwitcher
          afterSelectOrganizationUrl="/org/:slug"
          afterCreateOrganizationUrl="/org/:slug"
        />
        <UserButton afterSignOutUrl="/" />
      </nav>
      <main>{children}</main>
    </ClerkProvider>
  )
}
```

### Server-Side Auth Data
```tsx
// app/dashboard/page.tsx
import { auth } from '@clerk/nextjs/server'

export default async function DashboardPage() {
  const { userId, orgId, orgRole } = await auth()

  if (!userId) redirect('/sign-in')

  // Fetch org-scoped data
  const data = await fetchProjectsForOrg(orgId)

  return <Dashboard data={data} role={orgRole} />
}
```

### Organization Sync in Middleware
```ts
// middleware.ts — Auto-activate org from URL
export default clerkMiddleware(
  async (auth, req) => {
    await auth.protect()
  },
  {
    organizationSyncOptions: {
      organizationPatterns: ['/orgs/:slug', '/orgs/:slug/(.*)'],
      personalAccountPatterns: ['/profile'],
    },
  }
)
```

### RBAC Pattern
```tsx
// Check permissions server-side
export default async function AdminPage() {
  const { userId } = await auth()
  const { has } = await auth()

  const isAdmin = await has({ permission: 'org:admin:access' })

  if (!isAdmin) return notFound()

  return <AdminDashboard />
}
```

**Migration Complexity:** 3/5 (v6 API changes require async updates; good codemod support)

---

## 8. Dashboard UI Patterns

### Layout Patterns

#### Sidebar Shell (Most Common for SaaS)
```
┌──────────┬──────────────────────────────────┐
│          │  Header (user, org switcher)      │
│ Sidebar  ├──────────────────────────────────┤
│          │                                  │
│ Nav      │  Main Content                    │
│          │  (KPIs → Charts → Tables)        │
│          │                                  │
└──────────┴──────────────────────────────────┘
```

#### KPI Hierarchy (Information Architecture)
```
Primary:    KPIs, alerts, metrics requiring immediate attention → Top of page
Secondary:  Trends, comparisons, breakdowns → Below KPIs, in charts
Tertiary:   Detailed data, tables, drill-downs → Lower section, tabbed panels
```

### Essential Components

#### Command Palette (Cmd+K)
```tsx
'use client'
import { Command } from 'cmdk'
import { useEffect, useState } from 'react'

export function CommandPalette() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <Command>
          <Command.Input placeholder="Type a command..." />
          <Command.List>
            <Command.Group heading="Projects">
              <Command.Item>New Project</Command.Item>
              <Command.Item>View All Projects</Command.Item>
            </Command.Group>
            <Command.Group heading="Navigation">
              <Command.Item>Go to Settings</Command.Item>
              <Command.Item>Go to Billing</Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
```

#### Data Table Pattern (TanStack Table + shadcn)
```tsx
'use client'
import { useReactTable, getCoreRowModel, flexRender } from '@tanstack/react-table'

export function DataTable({ data, columns }: DataTableProps) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    enableSorting: true,
    enablePagination: true,
  })

  return (
    <Table>
      <TableHeader>
        {table.getHeaderGroups().map(headerGroup => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map(header => (
              <TableHead key={header.id}>
                {flexRender(header.column.columnDef.header, header.getContext())}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map(row => (
          <TableRow key={row.id}>
            {row.getVisibleCells().map(cell => (
              <TableCell key={cell.id}>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
```

#### Loading States (Progressive Disclosure)
```tsx
// Skeleton patterns
export function KpiCardSkeleton() {
  return (
    <Card>
      <CardHeader className="space-y-2">
        <Skeleton className="h-4 w-32" />    {/* Title */}
        <Skeleton className="h-8 w-24" />    {/* Value */}
        <Skeleton className="h-3 w-16" />    {/* Delta */}
      </CardHeader>
    </Card>
  )
}

// Use in parallel Suspense
export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <Suspense fallback={<KpiCardSkeleton />}>
          <RevenueCard />
        </Suspense>
        <Suspense fallback={<KpiCardSkeleton />}>
          <UsersCard />
        </Suspense>
        {/* ... */}
      </div>
    </div>
  )
}
```

#### Responsive Design Rules
```
Mobile:
├── Sidebar → Bottom tab bar (thumbs can't reach left sidebar)
├── Tables → Show 2-3 key columns, not all 8
├── Charts → Single sparklines instead of multi-series line charts
├── Touch targets → Minimum 44px tap targets
└── KPI cards → Stack vertically, 2 per row

Desktop:
├── Sidebar → 264px fixed width, collapsible
├── Tables → Full columns, inline actions on hover
├── Content → Cap main column at ~1200px
└── Density → Offer compact mode toggle for power users
```

**Migration Complexity:** 2/5 (purely patterns, no library changes)

---

## 9. React Hook Form + Zod

**Current Versions:** react-hook-form v7.x, zod v3.x  
**Last Updated:** Continuously maintained

### Integration Pattern
```bash
npm install react-hook-form @hookform/resolvers zod
```

### One Schema, Both Client & Server
```ts
// lib/validations/project.ts
import { z } from 'zod'

export const projectSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional(),
  status: z.enum(['active', 'archived', 'draft']),
  budget: z.number().positive().max(1_000_000),
})

export type ProjectFormData = z.infer<typeof projectSchema>
```

### Client-Side Form (React Hook Form)
```tsx
'use client'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { projectSchema, type ProjectFormData } from '@/lib/validations/project'

export function CreateProjectForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    reset,
  } = useForm<ProjectFormData>({
    resolver: zodResolver(projectSchema),
    mode: 'onBlur', // Validate on blur for better UX
  })

  async function onSubmit(data: ProjectFormData) {
    const result = await createProject(data)
    if (result?.error) {
      setError('root', { message: result.error })
      return
    }
    reset()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <Label htmlFor="name">Project Name</Label>
        <Input {...register('name')} id="name" />
        {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
      </div>

      <div>
        <Label htmlFor="budget">Budget</Label>
        <Input {...register('budget', { valueAsNumber: true })} type="number" id="budget" />
        {errors.budget && <p className="text-sm text-red-500">{errors.budget.message}</p>}
      </div>

      {errors.root && <p className="text-sm text-red-500">{errors.root.message}</p>}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Creating...' : 'Create Project'}
      </Button>
    </form>
  )
}
```

### Server Action (Same Schema Validation)
```ts
// app/actions/projects.ts
'use server'
import { projectSchema } from '@/lib/validations/project'
import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'

export async function createProject(data: ProjectFormData) {
  const session = await auth()
  if (!session.userId) return { error: 'Unauthorized' }

  // Server-side validation with same schema
  const result = projectSchema.safeParse(data)
  if (!result.success) {
    return { error: 'Validation failed', fieldErrors: result.error.flatten().fieldErrors }
  }

  await db.insert(projects).values({
    ...result.data,
    userId: session.userId,
  })

  revalidatePath('/dashboard/projects')
  return { success: true }
}
```

### With React 19 useActionState
```tsx
'use client'
import { useActionState, useTransition } from 'react'
import { createProject } from '@/app/actions/projects'

export function CreateProjectForm() {
  const [state, action, isPending] = useActionState(createProject, null)

  return (
    <form action={action} className="space-y-4">
      {/* Same form fields */}
      <Button type="submit" disabled={isPending}>
        {isPending ? 'Creating...' : 'Create Project'}
      </Button>
      {state?.success && <p className="text-green-500">Created!</p>}
    </form>
  )
}
```

### Dynamic Fields (useFieldArray)
```tsx
import { useFieldArray } from 'react-hook-form'

function TeamMembersForm() {
  const { control, register } = useForm({
    resolver: zodResolver(teamSchema),
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'members',
  })

  return (
    <div>
      {fields.map((field, index) => (
        <div key={field.id}>
          <Input {...register(`members.${index}.name`)} />
          <Input {...register(`members.${index}.email`)} />
          <Button type="button" onClick={() => remove(index)}>Remove</Button>
        </div>
      ))}
      <Button type="button" onClick={() => append({ name: '', email: '' })}>
        Add Member
      </Button>
    </div>
  )
}
```

**Migration Complexity:** 2/5 (additive; replaces ad-hoc validation)

---

## 10. Vercel Deployment

**Platform:** Vercel (vercel.com)  
**Latest Features:** Fluid Compute, Edge Config, Cron Jobs, Multi-Environment

### Pre-Launch Checklist
```
✅ Custom domain configured and verified
✅ www → apex redirect set
✅ Environment variables scoped per environment
✅ Preview deployments password protected (if sensitive data)
✅ Spend alerts configured ($20, $50, $100 thresholds)
✅ Error monitoring connected (Sentry)
✅ ISR revalidation times set appropriately
✅ output: 'standalone' in next.config.js (if self-hosting)
```

### Environment Variables Setup
```bash
# Add secrets via CLI (never in code)
vercel env add DATABASE_URL production
vercel env add STRIPE_SECRET_KEY production
vercel env add CLERK_SECRET_KEY production

# Pull for local development
vercel env pull .env.local
```

```env
# .env.local (gitignored by default)
DATABASE_URL=postgresql://user:pass@localhost:5432/mydb
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

### Critical Rules
```
NEXT_PUBLIC_ prefix → Baked into client bundle at build time
                    → NEVER use for secrets/API keys
                    → Use for: app URL, analytics ID, publishable keys

No prefix           → Server-only (Route Handlers, Server Actions, middleware)
                    → Use for: database URLs, API keys, JWT secrets
```

### Edge Functions vs Node Runtime
```ts
// Edge Runtime — use for: middleware, auth checks, geo-based routing
export const runtime = 'edge' // Fast cold start, limited APIs

// Node Runtime — use for: database queries, file I/O, heavy computation
export const runtime = 'nodejs' // Full Node.js API access
```

### Feature Flags with Edge Config
```ts
// middleware.ts — Toggle features without redeployment
import { EdgeConfigClient } from '@vercel/edge-config'

const edgeConfig = EdgeConfigClient({ connectionString: process.env.EDGE_CONFIG })

export async function middleware(request: NextRequest) {
  const featureFlags = await edgeConfig.get('feature-flags')

  if (featureFlags?.maintenanceMode) {
    return NextResponse.rewrite(new URL('/maintenance', request.url))
  }

  return NextResponse.next()
}
```

### Preview Deployments Pattern
```
Branch: feat/new-pricing → vercel.app/feat-new-pricing-abc123
Branch: fix/auth-bug    → vercel.app/fix-auth-bug-def456

Preview env vars:
├── DATABASE_URL → staging database
├── STRIPE_SECRET_KEY → sk_test_...
└── NEXT_PUBLIC_API_URL → staging API
```

### Cron Jobs
```ts
// vercel.json
{
  "crons": [
    {
      "path": "/api/cron/send-reports",
      "schedule": "0 9 * * 1" // Every Monday at 9am
    },
    {
      "path": "/api/cron/cleanup-sessions",
      "schedule": "0 */6 * * *" // Every 6 hours
    }
  ]
}
```

### Performance Monitoring
```ts
// app/layout.tsx — Analytics + Speed Insights
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/next'

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
```

### Deployment Commands
```bash
# Deploy to preview
vercel

# Deploy to production
vercel --prod

# Check build logs
vercel logs [deployment-url]

# Run functions locally
vercel dev
```

**Migration Complexity:** 1/5 (Git push → auto-deploy; zero config for standard Next.js)

---

## Summary: Recommended Tech Stack

| Layer | Tool | Version |
|-------|------|---------|
| Framework | Next.js (App Router) | 15.x |
| UI Library | React | 19.x |
| Styling | Tailwind CSS | v4.x |
| Components | shadcn/ui | v4.x |
| Server State | TanStack Query | v5.x |
| Client State | Zustand | v5.x |
| Forms | React Hook Form + Zod | v7.x + v3.x |
| Auth | Clerk | @clerk/nextjs v6 |
| Tables | TanStack Table | v8.x |
| Deployment | Vercel | Latest |
| Database | PostgreSQL + Drizzle ORM | Latest |

### Complexity Summary

| Migration | Score | Effort |
|-----------|-------|--------|
| Tailwind v4 config | 2/5 | ~2 hours |
| shadcn/ui | 1/5 | ~30 min |
| TanStack Query | 2/5 | ~4 hours |
| Zustand | 1/5 | ~1 hour |
| React Hook Form + Zod | 2/5 | ~3 hours |
| Clerk v6 | 3/5 | ~4 hours |
| React 19 features | 3/5 | ~2 days |
| Next.js 15 App Router | 4/5 | ~1-2 weeks |
| Dashboard UI patterns | 2/5 | ~1-2 days |
| Vercel deployment | 1/5 | ~1 hour |
