# Index media

The production Worker requires a private R2 binding in the workshop's existing
`scroll-hybrid/catalog-worker/wrangler.toml` alongside the existing bindings.

```toml
[[r2_buckets]]
binding = "MEDIA_R2"
bucket_name = "vanok-index-media"
```

Deploy from the workshop, keeping the complete admin page, the signature service,
the existing Durable Object migration and the content sync schedule. The bucket
must stay private. The Worker checks publication or editor access before serving
`/media/<key>` and `/admin-media/<key>`. D1 retains the same media keys.

New files from the admin and content sync go to R2. For old keys missing in R2,
keep the MEDIA KV binding and the MEDIA_FILES Durable Object binding. Pending
large uploads use the private `pending/` prefix and the Durable Object alarm
cleans up incomplete sessions. Do not remove R2 on rollback after new uploads.
Keep the R2 read path in any rollback build.

Run `node --test scroll-hybrid/catalog-worker/*.test.mjs` before deploying.
Check that a private request without a session fails, a published video supports
byte ranges, and the public catalog still references the original URLs.
