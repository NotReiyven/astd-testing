# ASTD Value List — Persistent System Audit & Progress Log

**Audit Mode:** Read-Only Analysis (`no application source code modified`)  
**Workspace:** `c:\Users\Admin\Documents\astd-value-list-`  
**Git Branch / Head:** `main` @ `96e97932` (`feat: add Collectible tag and Google Sheets color sync`, working tree clean prior to audit file creation)  
**Last Updated:** 2026-12-07T16:13:00+08:00  

---

## 1. Audit Phase Progress

| Phase | Scope | Status |
|---|---|---|
| Phase 0: Workspace, Git, Tooling & Docs Discovery | `package.json`, `tsconfig*.json`, `eslint.config.js`, `vite.config.ts`, `vitest.config.ts`, `vercel.json`, `README.md`, `DESIGN.md`, `docs/feedback-audit.md`, `scripts/check-*.mjs`, `depcheck.json` | **Completed** |
| Phase 1: Serverless API & Sync Pipeline (`api/*`, `_lib/*`) | All 10 files under `api/` and all 4 files under `_lib/`, plus `scripts/prerender-seo.mjs` and `scripts/sql/get_public_tables_rls.sql` | **Completed** |
| Phase 2: Core State, Context, Auth, Offline Queue & Stores | `src/main.tsx`, `src/context/UnitContext.tsx`, `src/lib/{supabase,offlineQueue,alertEngine,logger,errors,safeStorage}.ts`, all primary Zustand stores | **Completed** (remaining minor modal stores queued in Phase B) |
| Phase 3: Core Feature Channels & Trade Analyzer | `MainCanvas/*` (main views & cards), `HistoryModal/*`, `TradeAnalyzer/*`, `TradingAdsChannel.tsx`, `AdInteractionModal.tsx`, `AdComposerModal.tsx`, `InventoryChannel.tsx`, `AdminChannel.tsx` (partial), `SecuritySettingsTab.tsx`, `AuditStreamTab.tsx`, `CommentsStreamTab.tsx`, `HomeChannel.tsx`, `ExtraNoticesChannel.tsx`, `NotificationsChannel.tsx`, `LegalChannel.tsx`, `NotFoundChannel.tsx`, `TutorialChannel/index.tsx`, `DictionaryTab.tsx`, `simulatorEngine.ts` | **In Progress** |
| Phase 4: Shared UI, Layout Modals, Guides & Remaining Subcomponents | `WelcomeModal.tsx`, `AquaGuideOverlay.tsx`, `layout/*`, `shared/*`, `ui/*`, remaining `MainCanvas`, `TradeAnalyzer`, `TutorialChannel`, `InventoryChannel` files | **Pending (Next: Phase A/B)** |
| Phase 5: Deep Monolith vs Refactor Audit & Scripts/Styles/Config Sweep | `ProfileChannel.tsx` (full read vs `ProfileChannel/*` parity), `AdminChannel.tsx` remaining sections, `scripts/*`, `src/styles/*`, `src/data/*`, `src/hooks/*` remaining | **Pending (Phase C)** |
| Phase 6: Final Cross-Feature Verification & Final Report Reconciliation | Cross-check all open questions, verify zero missed files, finalize severity & P0-P3 plan | **Pending** |

---

## 2. Baseline Verification Results (Latest Runs)

- `npm run typecheck` (`tsc -p tsconfig.json --noEmit`): Exited `0`. Note: `tsconfig.json` includes only `src` and `scripts/images.ts` (`strict: false`, `strictNullChecks: true`, `noImplicitAny: true`).
- `npx tsc -p tsconfig.node.json --noEmit`: Exited `0` (checks `vite.config.ts`, `api/**/*.ts`, `_lib/**/*.ts` with `strict: false`).
- `npm run lint` (`eslint .`): Exited `0`, **0 errors, 173 warnings** (predominantly `@typescript-eslint/no-explicit-any` plus hook dependency warnings e.g. `MarketStatsPanel.tsx:251`).
- `npm run test:run` (`vitest run`): **Passed 2 files / 4 tests** (`src/lib/__tests__/sanity.test.ts` (2), `src/lib/__tests__/collectibleTag.test.ts` (2)). Zero test coverage for core calculation, parsing, offline queue, APIs, or auth.
- `npm run check:secrets`: Exited `0`, **PASSED vacuously (`Scanned 0 file(s)`)** because tracked `dist/` has no `dist/index.html` or `dist/assets/`.
- `npm run check:rls`: Exited `0`, **SKIPPED** (`SUPABASE_DB_URL` is not set).
- `npm audit --omit=dev --json`: Exited `1`, **3 vulnerabilities** (`dompurify <=3.4.18` High, `react-router` High, `react-router-dom` Moderate).
- `npm run build`: **Not run** because `dist/`, `public/sitemap.xml`, and `public/robots.txt` are git-tracked and `npm run build` mutates workspace files.

---

## 3. Confirmed Findings Register (Do Not Overwrite Without Reclassification Note)

### Critical
- **CRIT-01 (`VERIFIED`):** `avgStat` in `src/app/components/TradeAnalyzer/summaryUtils.tsx` (lines 61-83) declares `const totalWeight = 0;` and never increments it. Always returns `"-"`, breaking rarity averages in `TradeSummaryBox`, `AdInteractionModal`, `getShareText` (lines 299-303), and forcing `getRa` (lines 229-237) to fall back to `10/10 = 1.0`, zeroing the rarity multiplier in `getTradeForecast` and Academy `simulatorEngine.ts`.
- **CRIT-02 (`VERIFIED`):** Offline queue items are never deleted after sync and retry counters never match (`src/lib/offlineQueue.ts` lines 242-285, `src/hooks/useNetworkSync.ts` lines 283-287 & 376-401). `enqueueSigned` never persists `_syncId`, so `removeVerifiedItems` filters `!idSet.has(undefined)` (removing nothing) and retry reconciliation cannot match `entry?._syncId`. Also `getVerifiedQueue` line 242 only strips `{ _sig, _owner, _queuedAt, ...payload }`, so storing `_syncId`/`_attempts` without stripping them there breaks HMAC verification.

### High
- **HIGH-01 (`VERIFIED`):** `restoreDeletedAd` (`src/store/useTradingAdsStore.ts` lines 536-545) calls `supabase.from("trading_ads").insert(ad)` with a joined `TradingAd` object (including nested `profiles`) while `createAd` (lines 430-437) uses `supabase.rpc("create_trading_ad", ...)` to bypass direct INSERT RLS.
- **HIGH-02 (`VERIFIED`):** `api/admin/masterSync.ts` (lines 222-226, 348-352) inserts `{ moderator_id, action, details }` into `moderation_logs` (ignoring errors), whereas `useAdminIntel.ts` (lines 805-810), `App.tsx` (lines 410-415), and `useProfileStore.ts` (lines 853-860) use `{ target_user_id, moderator_id, action_type, reason }`.
- **HIGH-03 (`VERIFIED`):** `scripts/prerender-seo.mjs` (lines 22-24) and `api/unitMeta.ts` (lines 158-161) parse `src/data/units.ts` with single-line regex `/^\s*"([^"]+)":\s*(\{[^}]+\}),?\s*$/`, silently skipping all multi-line entries (lines 23-250+, New Units). Tracked `dist/unit-meta.json` is also missing.
- **HIGH-04 (`VERIFIED`):** No SQL schema/migrations/RLS definitions exist in the repository; `scripts/sql/get_public_tables_rls.sql` (referenced by `api/admin/securityStatus.ts` line 85) is empty (0 bytes). Privileged admin/master writes (`useAdminIntel.ts` lines 1443-1546, `SecuritySettingsTab.tsx` lines 499-568) run via direct browser Supabase calls relying solely on unverified Postgres RLS.
- **HIGH-05 (`VERIFIED`):** `ad_votes` (`TradingAdsChannel.tsx` line 384, `useAdInteractionStore.ts` line 681) and `comment_votes` (`useAdInteractionStore.ts` lines 814-820) `.upsert(...)` calls omit `onConflict`, risking duplicate rows or `23505` errors on vote flips.
- **HIGH-06 (`VERIFIED`):** `src/app/App.tsx` (lines 110-112) imports `./components/ProfileChannel`, resolving the legacy 3,389-line monolith `src/app/components/ProfileChannel.tsx` instead of `src/app/components/ProfileChannel/index.tsx`. All 20+ refactored files in `ProfileChannel/` are dead code in production.

### Medium
- **MED-01 (`VERIFIED`):** `smartParser.ts` (lines 303-328, 452-475) fails to extract prefix/suffix multipliers like `"2x death"` because `\b(\d+)\b` has no word boundary between `2` and `x`.
- **MED-02 (`VERIFIED`):** `repostAd` (`useTradingAdsStore.ts` lines 569-601) calls `createAd` before `deleteAd`, hitting the 3-ad cap/cooldown and firing a contradictory `"Trade ad deleted."` Undo toast.
- **MED-03 (`VERIFIED`):** `useTradingAdsStore.createAd` (lines 406-410) writes unsigned items into `astd_offline_ads` via `setIdb` instead of `enqueueSigned`.
- **MED-04 (`VERIFIED`):** `useCrossTabSync.ts` (lines 79-83) listens to `window` `"storage"` event for `astd_offline_*` keys, which never fires for `idb-keyval` (`IndexedDB`).
- **MED-05 (`VERIFIED`):** Dead "Vault Insights" (`InventoryChannel.tsx` lines 267-273 & 1003: `!isReadOnly && viewedProfileData?.vault_view_count > 0` is unreachable) and empty `<Sparkline data={[]} />` placeholder (line 1142).
- **MED-06 (`VERIFIED`):** N+1 per-card queries in `SentimentVoteStrip.tsx` (lines 28-33: 2 queries per unit card) and `VanguardAdCard` (`TradingAdsChannel.tsx` lines 313-343) before batch votes hydrate.
- **MED-07 (`VERIFIED`):** `TradeSectionPanel.handleAdd` (line 252) omits `u.valueMin` fallback (setting `"range"` units to `0`), and `useTradeStore` never reconciles `localStorage` cached `TradeCard.value` against live `/api/syncSheet` data.
- **MED-08 (`VERIFIED`):** `useAdminIntel.deleteComment` Undo (lines 1072-1074, 1121-1125) attempts to insert `targetComment` containing joined `profiles` object into `ad_comments`.
- **MED-09 (`VERIFIED`):** `NotFoundChannel.tsx` (lines 4-12) dispatches unregistered events `"navigate-channel"` and `"open-trade-analyzer"` (`useGlobalEvents.ts` lines 117-118 listen for `document` `"navigate"` and `window` `"open-analyzer"`).
- **MED-10 (`VERIFIED`):** `api/cronHistory.ts` (line 164) `.limit(1000)` on `unit_current_state`; `api/admin/masterSync.ts` (line 241) `listUsers({ page: 1, perPage: 1000 })` truncation; `api/syncSheet.ts` (line 57) reads Netlify `process.env.URL` instead of Vercel domain config.
- **MED-11 (`VERIFIED`):** `api/profile/view.ts` (lines 16-56) is unauthenticated, trusts `x-forwarded-for`, skips `type` validation (returning `200 counted: true` on invalid `type`), and ignores RPC errors.
- **MED-12 (`VERIFIED`):** `api/admin/notifyBreach.ts` (line 153) is orphaned (no UI caller) and sends from placeholder `security@yourdomain.com`; `SecuritySettingsTab.tsx` (`alertSchema` lines 86-90) allows non-HTTP URLs (mitigated on render by `SecurityBanner.tsx` lines 99-110).

### Low
- **LOW-01 (`VERIFIED`):** `npm run typecheck` excludes `api/` & `_lib/`; `tsconfig.json` and `tsconfig.node.json` disable `strict`.
- **LOW-02 (`VERIFIED`):** `check-secrets.mjs` exits `0` when scanning `0` bundle files.
- **LOW-03 (`VERIFIED`):** `npm audit --omit=dev` flags `dompurify <=3.4.18` and `react-router` / `react-router-dom`.
- **LOW-04 (`VERIFIED`):** Stray/dead artifacts: `rc/hooks/useVisualViewport.ts`, unused `MODAL_GIVE_SEED`/`MODAL_GET_SEED`/`SEARCHABLE_UNITS` in `src/data/config.ts`, stale `depcheck.json`, tracked `dist/` missing assets/`unit-meta.json`.
- **LOW-05 (`VERIFIED`):** 173 ESLint warnings (`no-explicit-any`, missing `useEffect` deps e.g. `MarketStatsPanel.tsx:251`).
- **LOW-06 (`VERIFIED`):** `SecuritySettingsTab.tsx` (lines 679-688) `"MASTER-UNLOCK"` passphrase prompt includes an `"Auto-fill"` button.

---

## 4. Inspected Modules Checklist & Remaining Inspection Queue

### Already Inspected (Phases 0–3)
- Root configs & docs: `package.json`, `tsconfig.json`, `tsconfig.node.json`, `eslint.config.js`, `vite.config.ts`, `vitest.config.ts`, `vercel.json`, `index.html`, `README.md`, `DESIGN.md` (1-380), `docs/feedback-audit.md`, `depcheck.json`
- Server & scripts inspected: `_lib/*` (`clearance.ts`, `logger.ts`, `parseSheet.ts`, `slug.ts`), `api/*` (all 10 files), `scripts/{audit-images,check-rls,check-secrets,prerender-seo}.mjs`, `scripts/sql/get_public_tables_rls.sql`
- Core & stores inspected: `src/main.tsx`, `src/app/App.tsx`, `src/context/UnitContext.tsx`, `src/types.ts`, `src/components/EnvMissingScreen.tsx`, `src/lib/{supabase,offlineQueue,alertEngine,logger,errors,safeStorage}.ts`, `src/lib/__tests__/*`, `src/store/{useAuthStore,useTradeStore,useInventoryStore,useTradingAdsStore,useAdInteractionStore,useNotificationStore,useProfileStore,useUnitSentimentStore,useLayoutStore,useToastStore}.ts`, `src/workers/parser.worker.ts`
- Channels/components/hooks inspected: `MainCanvas/*` (core + `TierGridCard`, `SentimentVoteStrip`, `UnitListTable`, `useCanvasVirtualization`), `HistoryModal/{index,HistoricalChart,MarketStatsPanel}`, `TradeAnalyzer/{index,TradeSummaryBox,TradeSectionPanel,SmartParserMenu,ActiveCardRow,smartParser,summaryUtils}`, `TradingAdsChannel.tsx`, `AdInteractionModal.tsx`, `AdComposerModal.tsx`, `InventoryChannel.tsx`, `InventoryChannel/{Sparkline,ValueBreakdownModal,inventoryUtils}`, `ProfileChannel.tsx` (partial), `ProfileChannel/{index,hooks/*,tabs/*}` (partial), `Profile/{ProfileCustomizerModal,DeleteAccountModal,TradeJournalTab}`, `Admin/{SecuritySettingsTab,AuditStreamTab,CommentsStreamTab}`, `AdminChannel.tsx` (partial), `HomeChannel.tsx`, `ExtraNoticesChannel.tsx`, `NotificationsChannel.tsx`, `LegalChannel.tsx`, `NotFoundChannel.tsx`, `TutorialChannel/{index,DictionaryTab,simulatorEngine}`, `layout/{TopBar,Sidebar,CommandPalette,SyncBanner,GlobalToastContainer,ExternalLinkModal,MiniProfilePopout,SecurityBanner}`, `hooks/{useNetworkSync,useCrossTabSync,useAdminIntel,useInventoryManager,useUnitHistory,useShowDelay,useAdCooldown,useAlertEngine,useAppBoot,useGlobalEvents,useGuideSystem,useKeyboardShortcuts,usePresence,useTradeUndo,useValueListNotification,useSEO}`, `rc/hooks/useVisualViewport.ts`

### Remaining Files Still Requiring Inspection
- **Batch A (Layout, Guides, Shared & UI):**
  - `src/app/components/WelcomeModal.tsx`
  - `src/app/components/guides/AquaGuideOverlay.tsx`
  - `src/app/components/layout/{CookieBanner,KeyboardShortcutsModal,LiveAvatars,LoginRecommendationModal,SplashScreen}.tsx`
  - `src/app/components/shared/{BulkSelectionDock,CollapsibleSection,DiscordRolePill,Formatters,GranularErrorBoundary,LegalDocument,ProfileViewCount,ResponsiveToolbar,UnitAvatar,UserAvatar,ViewingUserBar}.tsx`
  - `src/app/components/ui/{AsyncButton,CustomColorPicker,EmptyState,ErrorState,GlobalTooltip,InlineHint,QuantitySelector,StatusPill,button,utils}.tsx`
- **Batch B (Feature Subcomponents, Hooks & Remaining Stores):**
  - `src/app/components/MainCanvas/{CanvasSkeleton,CustomDropdown,LazyRender}.tsx`
  - `src/app/components/MainCanvas/UnitCard/{GridStatBox,GridStatusBadge,GridValueDisplay}.tsx`
  - `src/app/components/MainCanvas/HistoryModal/{AuditTimeline,SnapshotDiffList,formatters}.ts*`
  - `src/app/components/TradeAnalyzer/TradeNotices.tsx`
  - `src/app/components/TutorialChannel/{SandboxTab,SimulatorTab,TheoryTab,TutorialUI}.tsx`
  - `src/app/components/InventoryChannel/{InventoryVaultSkeleton,TradingCardSlot}.tsx`
  - `src/hooks/{useAsyncAction,useBottomSheet,useCanvasScroll,useMobileSwipe,useModalStack,usePanelResize,useSavePresetHotkey,useStickyState,useTradeGlobalInput}.ts`
  - `src/store/{useExternalLinkStore,useHistoryModalStore,useVaultModalStore}.ts`
  - `src/lib/motionTokens.ts`
- **Batch C (Deep Monolith Parity, Remaining Admin/Profile, Data, Scripts, Styles, Config):**
  - `src/app/components/ProfileChannel.tsx` (lines 1-970 & 1126-3259) vs `src/app/components/ProfileChannel/*` parity audit
  - `src/app/components/AdminChannel.tsx` (lines 451-1679 & 1798-2900)
  - `src/data/{constants,images,legal}.ts`
  - `src/styles/{fonts,globals,index,tailwind,theme}.css`
  - `scripts/{download-new-images,fetch-images}.mjs`, `scripts/{images,setUserJoinNumber}.ts`
  - `.github/PULL_REQUEST_TEMPLATE.md`, `.gitignore`, `.gitingestignore`, `.nvmrc`, `.prettierrc.json`, `postcss.config.mjs`, `src/types/framer-motion.d.ts`, `src/vite-env.d.ts`

---

## 5. Open / Unresolved Questions
1. What exact Postgres RLS policies, unique constraints, triggers, and RPC bodies (`create_trading_ad`, `admin_assign_role`, `admin_nuke_account`, `increment_profile_view`, `increment_vault_view`, `get_public_tables_rls`) are deployed in Supabase?
2. Does `ProfileChannel.tsx` contain recent bug fixes or privacy/security checks that are missing from `ProfileChannel/index.tsx` (or vice versa)? (To be resolved in Batch C.)
3. Are there any remaining bugs in `SandboxTab` / `SimulatorTab` / `AquaGuideOverlay` / `BulkSelectionDock` / `useBottomSheet` / `useModalStack` / `usePanelResize` / `useTradeGlobalInput`? (To be resolved in Batches A & B.)
