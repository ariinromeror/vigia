# App cards

A **card** tells Vigía what a container is. It travels in Docker labels, next to the app, so a new app introduces
itself and Vigía needs no change. The gatekeeper reads the labels and sends them with the state of each app.

## The seven labels

| Label | What it says | Limit | If missing or not valid |
|---|---|---|---|
| `vigia.name` | Name for people | 60 characters | The container's name |
| `vigia.about.es` | What it is for, in one sentence (Spanish) | 200 characters | "No description" |
| `vigia.about.en` | The same in English | 200 characters | "No description" |
| `vigia.kind` | `real`, `test` or `panel` | one of the three | `real` |
| `vigia.group` | The box it belongs to | 40 characters | "Unclassified" |
| `vigia.repo` | GitHub repository, `owner/name` | 39 and 100 characters | No repository |
| `vigia.manageable` | `true` lets the panel restart, stop and start it | `true` | Not manageable |

- Spaces at both ends are cut. A text is one line: line breaks and other control characters are not accepted.
- A value that is not valid counts as missing. The other labels of the same container still count, and the report
  is never refused because of a label.
- Text is shown as text. HTML in a label is not interpreted.
- An app with no card counts as real, so that no failure is silenced by an oversight.

## `vigia.kind` gives no permissions

It only says what the app is (for example, which apps add up as "the panel" in the memory alert). Whether an app can
be restarted depends on `vigia.manageable` and on the list of pieces of the panel
([ADR 0015](adr/0015-panel-protection-list.md)). Those pieces are always `panel` and never manageable, whatever their
labels say.

## Adding an app

```yaml
services:
  notes:
    image: ghcr.io/someone/notes:1.4.0
    labels:
      vigia.name: "Notes"
      vigia.about.es: "Guarda las notas de casa."
      vigia.about.en: "Keeps the household notes."
      vigia.kind: real
      vigia.group: "Home"
      vigia.repo: someone/notes
      vigia.manageable: "true"
```

Recreate the container (`docker compose up -d`): the card shows up with the next report.
