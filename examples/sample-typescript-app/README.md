# sample-shop (BloodGraph demo repository)

An original, intentionally small TypeScript backend used to demonstrate BloodGraph.
It is never executed by BloodGraph; it is only read as text.

Built-in facts BloodGraph must discover:

| Feature | Where |
|---|---|
| API gateway | `src/gateway/` |
| Authentication | `src/auth/` (barrel `index.ts` with re-exports) |
| User / order / payment / inventory services | `src/services/*` |
| Database repository | `src/database/` |
| Shared utilities | `src/shared/` |
| External packages | `express`, `jsonwebtoken`, `pg`, `zod`, `react` |
| Path aliases | `@shared/*`, `@db` in `tsconfig.json` |
| Circular dependency | `orderService.ts` <-> `paymentService.ts`, plus `orderService.ts` <-> `inventoryService.ts` (type-only import): one strongly connected group of 3 files |
| Architecture violation | `orderController.ts` imports `src/database/repository.ts` |
| Dynamic import | `orderController.ts` -> `reports/salesReport.ts` |
| Unresolved import | `paymentService.ts` -> `../../config/flags` (file does not exist) |
| TSX | `src/admin/Dashboard.tsx` |
