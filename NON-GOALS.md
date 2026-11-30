# Non-goals

What this project decided **not** to do, with the date and the reason. Only the maintainer reopens an item;
ideas still under discussion are in [PROPOSALS.md](PROPOSALS.md).

| Date | Item | Reason |
|---|---|---|
| 2026-11-30 | Custom node ids in `addNode` (asked in the Wolf-Byte and fabrice8 forks) | Not needed: to name a node, use `name` (`getNodesFromName`) or a field of `data`. Ids are part of the DOM (`node-<id>`) and of the connection classes, so names with spaces or accents would need escaping in the whole library. Revisit only with a refactor of the drawing. |
