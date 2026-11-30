# Proposals

Ideas under analysis, not approved yet. An approved proposal moves to the [roadmap](ROADMAP.md); a refused one, to
[NON-GOALS.md](NON-GOALS.md).
Issue and pull request numbers refer to the [original project](https://github.com/jerosoler/Drawflow).

## Survey of the forks (2026-11-20)

The original project has 894 forks. 142 were pushed after being created, and 79 have commits that the original
does not have (GitHub compare of each fork's default branch with `jerosoler/Drawflow:master`). Forks with only
renames, builds, deletions, application code or test commits were left out. Each idea below lists the forks
where it appears; *done* means this project already has it.

### Already done here

| Idea | Forks |
|---|---|
| Multi-selection, move and delete together | brneas, TheRobotFox |
| Locked / undraggable nodes | saintmatthieu |
| Labels on connections | modaresimr (Drawflow-EdgeLabel), mokaddem |
| Undo and redo | decisionrules |
| `zoomFit`, CSS variables, repair of one-sided connections on import, dragging outside the editor | hawwwran-simpleway |
| `centerNode`, `selectNode` | DanieleMarrone, brneas |
| Connection classes by node type, drop on a node connects to its first input | mofolo |
| Loop for backward connections | konum |
| `zoom_use_ctrl_key` | eviltik |
| Reuse of `contextmenuDel` | filchy |
| TypeScript types | signait, phosph, LordDeatHunter, pantharius, hawwwran-simpleway, chriso86 |
| Sanitized node HTML (`sanitize_html`) | imodoye94 |
| `addNodeInput`/`addNodeOutput` return the new port | sysrun |
| `nodePositionChanged` event with the new position (`nodeMoved` unchanged) | signait |
| End of a drag when the window loses the focus | phosph |
| Cursor while dragging (`.drawflow-dragging`, `.drawflow-panning`) | decisionrules |
| `connectionDblClick` event | makken772, sksithik |
| `getAllNodes`, `getConnectedNodes` | mikebreeze, zunayed-relisource |
| `updateNodeHtmlFromId` | brneas |
| `addReroutePoint` | phosph |
| Security policy (`SECURITY.md`); API documented in the TypeScript declarations | AbdulElahOthmanGwaith, corneil |
| `updateSingleConnection` | illusorium-studios |
| `bind_fields`, `bind_text` (df-* on p and span), `vue_data_props` | InDebted-Receive, zunayed-relisource, kellerkind87, LordDeatHunter |
| Auto-pan near the edge, background grid that follows the canvas | hawwwran-simpleway |
| Resizable textareas | brneas |
| Silent mode (`silently`) | signait, phosph |
| Ports inside the node content, spread of connections on a port | asked in this project |
| Prevent cycles, one connection per output | delgalaenza, sbglasius: possible with `connection_validator` (example in the manual) |

### Connections and ports

- **Typed ports and compatibility** (pantharius, DeeFuse, RexLyc, labrax, TheRobotFox; original #448): data types
  on inputs and outputs, connections only between compatible types, one link per typed output. Partly covered by
  `connection_validator`; a declarative form would need types in the data format.
- **Ports on any side** (mrsherlock88): each port leaves or enters top, bottom, left or right, with the curve
  following that side. Goes beyond `connection_direction`, which applies to the whole editor.
- **Orthogonal (step) routing** (pawelciesielka): lines with right angles, routed around the end nodes, with a
  choice of side.
- **Start a connection from an input** (Matthew-05; original #925): already listed in the roadmap review.
- **Labels or HTML on inputs and outputs** (hubroot: `addNodeInput(id, html)`): matches the roadmap item
  *Labels on inputs and outputs*.
- **Named (wireless) connections** (hawwwran-simpleway): a port connected to another by a signal name, without a
  line.

### Nodes and data

- **Node content as an element** (n2ref; original #932): already listed in the roadmap review.
- **Render function as `typenode`** (signait): a function that draws the node content, for React, Svelte or others
  without Vue-specific code.
- **Ids as numbers in events** (kokmok). Conflicts with the current rule (ids as text, except in `nodeCreated`);
  changing it would break applications. Not recommended.

### Interaction and view

- **Trackpad and two-finger pan** (InDebted-Receive): scroll to pan, pinch to zoom.
- **Highlight of the nodes connected to the selected one; search of nodes** (DanieleMarrone).

### Performance and robustness

- **Batch the redraw of connections during a drag** (hawwwran-simpleway): one redraw per animation frame. Related
  to the roadmap item *Faster import*.
- **Connection identity without class positions** (hawwwran-simpleway): read the ids of a connection from data
  attributes instead of `classList[1..4]` (see [Architecture](ARCHITECTURE.md#known-technical-debt)).

### Code and project

- **Modular TypeScript source** (hawwwran-simpleway, phosph, chriso86, mewcoder): a full rewrite would make the
  `pr/*` branches hard to offer to the original; the parts in `src/parts/` are a first step in that direction.
- **`var` to `const`/`let`** (illusorium-studios, DiogoM14, pantharius): 279 places in `src/` (harpia lint).

## Project

- **Update Playwright** (`devDependencies` and the CI image `mcr.microsoft.com/playwright`) to 1.55.1 or later: osv-scanner
  reports GHSA-7mvr-c777-76hp (high) in 1.48.2, in the browser download of `playwright install`. Not reached here:
  the browsers come from the Playwright image (`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`). Needs a change in the CI workflow.
- **Elkjs as a second layout engine**: layered layout that also places ports and routes edges with bends; larger
  than dagre.
