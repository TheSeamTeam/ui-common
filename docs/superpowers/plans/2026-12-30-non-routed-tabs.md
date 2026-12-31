# Non-Routed Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add tabs with content in the page's template to `@theseam/ui-common/tabs`.

**Architecture:** An internal base class holds what both kinds of tabs share. A small class provided by the layout connects `seamTabs` with the panel, and `seamTabContent` reads the current tab through the panel.

**Tech Stack:** Angular 20 signals, Jest, Storybook 9, CDK harnesses.

**Spec:** `docs/superpowers/specs/2026-12-30-non-routed-tabs-design.md`

## Global Constraints

- Exported types start with `TheSeam`; template-only members start with `_`.
- Signal inputs, `inject()`, OnPush. No new dependencies.
- `tabs` library code must not import from `tabbed`.
- Never use `$seam-tabs-*` in Sass math, color functions or `@if`.
- No customer data or app names. Conventional commits.
- Jest always with `--maxWorkers=2`. Don't push.

## Review Focus

- Tabs in `@for` with a bound name: content appears, with no error for unset inputs.
- `activeTab` names a tab inside an `@if`: other content is never created.
- `[(activeTab)]` on a plain property: a fallback causes no change detection error.
- Tab key while focus is on an inactive tab: focus leaves the tabs.
- A routed panel with its own `role`: the role is kept.

---

### Task 1: Share the nav logic

**Files:** Create `tabs-nav/tabs-nav-base.ts`, `tabs-nav/tabs-nav.html`, `tabs-nav/tabs-nav.scss`. Modify `routed-tabs/routed-tabs.component.ts`, `_tabs-theme.scss`. Delete the routed `.html` and `.scss`.

**Produces:** `abstract class TheSeamTabsNavBase` with `direction`, `overflow`, `resolvedDirection`, `resolvedOverflow`, and `protected abstract readonly _tabs: Signal<readonly TheSeamTabsNavItem[]>`, where an item has `isActive: Signal<boolean>` and `element: HTMLElement`.

- [ ] Move the code; the existing tabs specs are the test and must pass unchanged.
- [ ] Commit `refactor(tabs): share the nav logic of routed tabs`.

### Task 2: Tabs, tab and content

**Files:** Create `tabs/tabs.component.ts`, `tabs/tab.directive.ts`, `tabs/tab-content.directive.ts`, `tabs/tabs-group.ts`, `tabs-layout/tabs-connector.ts`, `tabs/tabs.component.spec.ts`. Modify the layout, panel, `styles/_tabs.scss`, `public-api.ts`.

**Consumes:** `TheSeamTabsNavBase`. **Produces:** the public API in the spec.

- [ ] Write a spec for each rule under "Which tab is active", "Content" and "Keyboard and accessibility", and for each Review Focus line. Run it and see it fail.
- [ ] Implement, with button resets in `_tabs.scss`. Run all tabs specs.
- [ ] Commit `feat(tabs): add tabs with content in the template`.

### Task 3: Harnesses and stories

**Files:** Create `testing/tab.harness.ts`, `testing/tabs.harness.ts`, `tabs/tabs.stories.ts`. Modify `testing/index.ts`.

**Produces:** `TheSeamTabHarness` and `TheSeamTabsHarness`, with the same methods as the routed ones except `getHref`.

- [ ] Write the stories listed in the spec, with play functions. Run them.
- [ ] Look at horizontal, vertical, wrapped and right-to-left beside routed tabs.
- [ ] Commit `test(tabs): add harnesses and stories for tabs`.

### Task 4: Documentation, deprecation and final checks

**Files:** Modify `README.md`, `tabbed/tabbed.component.ts`, `tabbed/tabbed.module.ts`.

- [ ] Document usage, selection, the outputs, the query param example and moving from `seam-tabbed`.
- [ ] Add the `@deprecated` JSDoc.
- [ ] Run the full Jest suite, lint, the production build, and a strict template against the build.
- [ ] Commit `docs(tabs): document tabs and moving from seam-tabbed`.
