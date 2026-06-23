---
name: clerk
description: Setup and configure Clerk authentication for Next.js apps - sign-in, sign-up, middleware, organizations, RBAC
license: MIT
compatibility: opencode
metadata:
  audience: developers
  workflow: authentication
---

## What I do

I help set up and configure **Clerk authentication** in Next.js projects. This includes:

1. **Installation** — @clerk/nextjs, CLI, SDK
2. **Sign-in/Sign-up** — components, routes, theming
3. **Middleware** — auth protection, public routes
4. **Organizations** — multi-tenancy, org switcher, RBAC
5. **Backend auth** — server-side auth(), JWT verification
6. **Integrations** — with shadcn/ui, Tailwind, React Hook Form

## When to use me

Use this skill when:
- Setting up authentication in a Next.js project
- Adding sign-in/sign-up pages
- Configuring Clerk middleware for route protection
- Setting up organizations/multi-tenancy
- Integrating Clerk with an existing backend (JWT verification)
- Debugging Clerk-related issues

## Setup Steps

### 1. Install Clerk CLI

```bash
npm install -g clerk
```

### 2. Authenticate

```bash
clerk auth login
```

### 3. Initialize in project

For existing Next.js project:
```bash
clerk init
```

For new project:
```bash
clerk init --framework next --pm npm
```

### 4. Install packages

```bash
npm install @clerk/nextjs
```

If using shadcn/ui:
```bash
npm install @clerk/ui
```

## Key Files

### middleware.ts (Next.js 15)
```typescript
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher([
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/webhook(.*)',
])

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
```

### Root layout.tsx
```tsx
import { ClerkProvider, SignInButton, SignUpButton, Show, UserButton } from '@clerk/nextjs'

export default function RootLayout({ children }) {
  return (
    <ClerkProvider>
      <html lang="ru">
        <body>
          <header>
            <Show when="signed-out">
              <SignInButton />
              <SignUpButton />
            </Show>
            <Show when="signed-in">
              <UserButton />
            </Show>
          </header>
          {children}
        </body>
      </html>
    </ClerkProvider>
  )
}
```

### Server-side auth
```typescript
import { auth } from '@clerk/nextjs/server'

export async function GET() {
  const { userId, orgId } = await auth()
  if (!userId) return new Response('Unauthorized', { status: 401 })
  // orgId is guaranteed if organizations are enabled
}
```

### JWT verification (Workers backend)
```typescript
import { jwtVerify } from 'jose'

export async function verifyToken(token: string, env: Env) {
  const { payload } = await jwtVerify(token, /* JWKS */, {
    issuer: env.CLERK_ISSUER,
  })
  return {
    userId: payload.sub!,
    orgId: payload.org_id as string,
  }
}
```

## Critical Rules

- `auth()` is **async** — always `await auth()`
- `ClerkProvider` goes **inside** `<body>`, not wrapping `<html>`
- Never expose `CLERK_SECRET_KEY` in client code
- Use `@clerk/nextjs`, not `@clerk/clerk-react`
- On Next.js 15 use `middleware.ts`, on 16+ use `proxy.ts`

## Verify

After setup, run:
```bash
clerk doctor
```
