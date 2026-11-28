# ClickUp component inspection — 9 November 2026

## What was actually inspected

The user-provided signed-in test workspace was inspected through its DOM, rendered computed styles and native import map. The earlier URL `main8.js` returned HTML because it had not been resolved through that import map. It was not evidence that the real client module was unavailable.

The resolved assets were downloaded into a temporary folder and analyzed by the official REA npm CLI, version 6.7.0:

| Artifact | Bytes |
| --- | ---: |
| main8-3e3d076c36.js | 1,494,436 |
| home-sidebar.component-a91ae6c699.js | 814,898 |
| list-view.component-f87fb9b36d.js | 102,206 |
| task-view.component-092d00f170.js | 150,468 |
| styles-4RWLAEY4.css (reference inspection only) | 941,430 |

REA analyzed four JavaScript files, 2,562,008 bytes, 580,011 AST nodes and 14,653 findings with **zero parse failures**. Graph coverage is partial because other imported modules were outside this bounded capture. This does not establish complete application or backend coverage.

Evidence ID: `ev_636734199d1673e857e887f087209ae6a8998f1fe0dad73154fb08cd45e450fd`.

The bounded report is [../outputs/clickup-component-analysis.json](../outputs/clickup-component-analysis.json). Full REA evidence is retained temporarily at `C:/Users/onlyf/AppData/Local/Temp/relay-clickup-ui-components-evidence.json`. Vendor bundles are not shipped in Relay.

## Framework and rendered components

The live `APP-ROOT` DOM attribute reports Angular **22.2.1**. These component elements were observed:

| Area | Observed components |
| --- | --- |
| Global actions | `cu-global-actions-bar`, `cu-workspace-picker-toggle`, `cu-search-modal-toggle` |
| App rail | `cu-simple-bar`, `cu-simple-bar-item`, `cu-simple-bar-item-icon` |
| Sidebar | `cu-home-sidebar`, `cu-sidebar-final`, `cu-sidebar-header`, `cu-sidebar-flat-tree`, `cu-sidebar-row-layout` |
| Tree / virtualization | `cdk-tree-node`, `cdk-virtual-scroll-viewport` |
| Location header | `cu-location-header`, `cu-location-header-breadcrumbs` |
| View tabs | `cu3-data-view-list`, `cu-data-view-item`, `cu-data-view-add-dropdown` |
| List | `cu-dashboard-table`, `cu-virtual-list-view`, `cu-entity-table`, `cu-data-table`, `virtuoso-grid-table` |
| Headers | `cu-data-table-header-cell`, `cu3-table-column-header` |
| Shared primitives | `cu3-avatar`, `cu3-icon`, `cu3-counter`, `cu3-badge` |

This is evidence of Angular/CDK and ClickUp-specific component families. It does not identify a shadcn, React or Bootstrap component kit. Relay retains its existing rendering stack and implements the observed interface with original components rather than executing vendor bundles and their unresolved service dependencies.

## Measured values used

| Property | Live reference value |
| --- | --- |
| Global bar | 40px high |
| App rail | 64px wide |
| Sidebar | 255px wide |
| Sidebar header | 40px; padding 8px 8px 4px 12px |
| Sidebar row | 28px; 14px text; 7px radius |
| Font | System stack beginning `-apple-system`, `BlinkMacSystemFont`, `Segoe UI Variable Text`, `Segoe UI` |
| Dark canvas / sidebar / separators | #111 / #191919 / #2a2a2a |
| Body text | #eee |
| Toolbar pills | 24px high; 12px type; weight 500; 12px radius; padding 4px 6px |
| Add Task | 24px high; 12px type; #eee background in dark mode |
| Table header | Muted 12px text |

The rebuilt list removes the extra heading, imported-file banner, tracker card, secondary title and repeated department columns from the default view. BA/Dev/QA/signoff columns remain available through Columns. Grouping supports None, Status and Module; groups collapse. Avatar, due date and priority cells open working edits using existing authorization and revision checks.

Login markup is unchanged. Before/after SHA-256 of `renderAuth` and its adjacent auth handlers: `f4391a5e8e7108412ab0d521cd5d4768d4bb2c0368071a636bf1824a1eb68dbc`. All workspace styles remain scoped to `.workspace-session`.
