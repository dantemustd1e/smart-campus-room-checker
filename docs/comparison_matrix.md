# Comparison matrix (with evidence)

| Criterion | Code-based | Low-code | Evidence |
|-----------|------------|----------|----------|
| Functional tests | 8 / 8 | 8 / 8 | `test_results.md`, screenshots |
| Build and repair time | about 2 min (AI agent, local) + about 6 min apply, test and publish in Bolt | about 9.5 min (build 8.7 + debug 0.7) | time logs; both AI-assisted, not a human measure |
| Customization | Full control: own layout, timeline, date picker, responsive, 83 automated tests | Widgets + one JS Object; Number min/max ignored; fixed layout, squeezed on narrow screens; "Built on appsmith" badge | code, screenshots |
| Security controls | Strict validation + unit tests, React escaping, 0 prod vulnerabilities, 24 dev-tool issues open | Same JS validation, no datasources or secrets; public link only, roles need Business plan; platform patching by vendor | `security_checklist.md` |
| Versioning / portability | Bolt versions, zip export, Git repo; standard React app runs anywhere | JSON export (Appsmith only); Git connect available but not connected | export files in this repo |
| Ongoing cost | $0 now (Bolt Free, token limits; any free static host) | $0 now (Appsmith Free); access control needs paid plan; Budibase Cloud has no free plan (from $299/month) | plan pages seen on 27 Nov 2026 |
