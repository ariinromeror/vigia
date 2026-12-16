# ADR 0015: The panel's own pieces are protected by a list

Status: accepted (2026-12-16)

## Context

Nobody should be able to restart, stop or start a piece of Vigía from Vigía: a stopped database or gatekeeper takes
the panel down, and the panel is then not there to bring it back.

Until `v1.0.0` the API refused every name starting with `vigia-`, plus `caddy`. Compose names every container of the
stack `vigia-<service>-1`, so the sample app (`vigia-sample-app-1`) was refused too, although it carries
`vigia.manageable=true` and exists to be restarted. The gatekeeper only looked at that label, so a label put by
mistake on the database would have been enough to stop it there.

## Decisions

- **One list, in one place.** `packages/shared/src/panel-containers.ts` names the five services: `api`, `worker`,
  `gatekeeper`, `db` and `caddy`. The API and the gatekeeper both read it.
- **It is checked twice, on different things.**
  - The API checks the *name it was asked for*, before the code is spent and before anything leaves the API.
  - The gatekeeper checks the *container Docker found*: its real name, or its Compose project and service labels.
    Docker accepts an id as well as a name, and a container can be renamed, so the text of the request is not enough.
    This check also holds if the API is the part that was broken into.
    A container whose labels name another Compose project is not a piece, whatever it is called: a `caddy` of the
    owner's keeps its alerts. The API still refuses actions on that bare name.
- **The list wins over the label.** The gatekeeper looks at the list first. `vigia.manageable=true` on a piece of the
  panel changes nothing.
- **The refusal keeps its code** (`GK_NOT_MANAGEABLE`), so the API goes on answering `ACTION_NOT_ALLOWED`. Only the
  message is new. Pieces of the panel are listed with `manageable: false`, so the web shows no buttons for them.

## Rejected

- **Only the label.** One wrong line in a compose file would make the database stoppable.
- **Keeping the prefix with an exception for the sample app.** Every new test app would need another exception.

## Consequences

- **A new long-running service in the stack must be added to `PANEL_SERVICES`**, with its name in
  `panel-containers.test.ts`. Until then it is still refused by the gatekeeper, unless it carries the label.
- One-shot services (`migrate`, `backup`, `restore-db`) are not on the list. They carry no label, so the gatekeeper
  refuses them.
- The Compose project must keep the name `vigia` (`name:` in `docker-compose.yml`). Under another name no
  piece would be recognised, and the label would be the only barrier left.
