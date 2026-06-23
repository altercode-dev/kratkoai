---
name: deploy
description: Deploy Cloudflare Workers to production with safety checks and rollback capabilities
license: MIT
compatibility: opencode
metadata:
  audience: developers
  workflow: deployment
---

## What I do

I handle the deployment of Cloudflare Workers to production with safety checks and best practices. This includes:

1. **Pre-deployment checks** - Verify code quality and tests pass
2. **Staging deployment** - Deploy to a staging environment first (if available)
3. **Production deployment** - Deploy to production with confirmation
4. **Post-deployment verification** - Verify the deployment was successful
5. **Rollback capability** - Rollback if issues are detected

## When to use me

Use this skill when:
- You're ready to deploy changes to production
- You want to ensure a safe deployment process
- You need to rollback a problematic deployment

## Deployment Steps

### 1. Pre-deployment Checks
```bash
# Run verification
npm run typecheck
npm test
npm run lint
```

### 2. Check Git Status
```bash
git status
git diff --stat
```
Ensure all changes are committed and pushed.

### 3. Deploy to Production
```bash
npx wrangler deploy
```

### 4. Verify Deployment
```bash
# Check worker logs
npx wrangler tail

# Test the endpoint
curl https://your-worker.workers.dev/
```

### 5. Rollback (if needed)
```bash
# List recent deployments
npx wrangler deployments list

# Rollback to previous version
npx wrangler rollback
```

## Safety Features

- **Confirmation required**: Always asks for confirmation before deploying
- **Pre-flight checks**: Verifies tests pass before deployment
- **Rollback plan**: Provides clear rollback instructions
- **Logging**: Shows deployment logs for debugging

## Environment Variables

Ensure these are set in your wrangler.jsonc or .env:
- `CLOUDFLARE_API_TOKEN` - Your Cloudflare API token
- `CLOUDFLARE_ACCOUNT_ID` - Your Cloudflare account ID

## Post-deployment

After successful deployment:
1. Verify the worker is responding correctly
2. Check for any errors in the logs
3. Monitor performance metrics
4. Update documentation if needed

## Rollback Procedure

If issues are detected:
1. Immediately rollback: `npx wrangler rollback`
2. Verify the rollback worked
3. Investigate the issue
4. Fix and redeploy when ready
