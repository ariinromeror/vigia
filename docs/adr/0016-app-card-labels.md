# ADR 0016: Each app describes itself with Docker labels

Status: accepted (2026-12-17)

## Context

The panel showed a list of container names. To group apps, explain what each one is for, tell real apps from test
ones and know where their code lives, Vigía needs a few facts about every container.

## Decisions

- **The card lives in labels next to the app** (`vigia.name`, `vigia.about.es`, `vigia.about.en`, `vigia.kind`,
  `vigia.group`, `vigia.repo`), written in its compose file and versioned with its code. See
  [app-card.md](../app-card.md).
- **One validation, in `@vigia/shared`.** `appCardFromLabels` reads the labels. A value that is missing or not valid
  counts as absent, so one bad label never drops a report. The API validates the card again when it arrives.
- **The pieces of the panel are always `panel`.** The gatekeeper forces it for the containers on the list of
  [ADR 0015](0015-panel-protection-list.md).
- **The card gives no permissions.** `vigia.manageable` and that list still decide what can be restarted.
- **The API stores a card only when it changes**, in the table `app_cards`. A report without cards (an older
  gatekeeper) gets the default one.

## Rejected

- **Writing the cards inside Vigía.** Quicker at first, but every new app would need a change in the panel.
- **A `CHECK` on the kind in the database.** A later kind would then need a change to an existing table.

## Consequences

- A new service of the stack needs a `vigia.kind` and a `vigia.group`; `infra/compose/test-compose.sh` checks it.
- Anyone who can set labels on a container can name it, but not give it powers over the panel.
- A card stays in the table after its app is gone.
