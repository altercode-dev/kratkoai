---
name: verify
description: Run verification checks (typecheck, lint, tests) to ensure code quality before committing
license: MIT
compatibility: opencode
metadata:
  audience: developers
  workflow: quality-assurance
---

## What I do

I run a comprehensive verification suite to ensure code quality before committing changes. This includes:

1. **Type checking** - Run TypeScript compiler to catch type errors
2. **Linting** - Check code style and potential issues
3. **Testing** - Execute test suite to verify functionality
4. **Build verification** - Ensure the project builds successfully

## When to use me

Use this skill when:
- Before committing code changes
- After implementing a new feature
- After fixing a bug
- When you want to verify your work is correct

## Verification Steps

### 1. Type Checking
```bash
npx tsc --noEmit
```
This checks for TypeScript errors without emitting files.

### 2. Linting
```bash
npm run lint
```
Or if using ESLint directly:
```bash
npx eslint src/
```

### 3. Testing
```bash
npm test
```
Runs the test suite to verify functionality.

### 4. Build
```bash
npm run build
```
Ensures the project builds successfully.

## How I work

1. I run each verification step sequentially
2. If any step fails, I stop and report the error
3. I provide clear error messages and suggestions for fixes
4. I only report success if ALL checks pass

## Output Format

I provide a clear summary:
- ✅ Type checking: PASSED
- ✅ Linting: PASSED  
- ✅ Tests: 6/6 PASSED
- ✅ Build: SUCCESS

Or if there are failures:
- ❌ Type checking: FAILED (3 errors)
  - src/index.ts:15 - Type 'string' is not assignable to type 'number'
  - ...
