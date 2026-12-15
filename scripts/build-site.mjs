// Use the same curated public files as the standalone Studio deployment.
process.env.DANSMEDIA_FRONTEND_ONLY = '1'
await import('./mobile-stage.mjs')
