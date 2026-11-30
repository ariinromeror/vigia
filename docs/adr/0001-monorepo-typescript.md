# ADR 0001: Monorepo with strict TypeScript

## Status

Accepted, 2026-11-30.

## Context

One person builds and maintains Vigía. The api, web, gatekeeper and worker all share the same
API contract, and everything runs on a small 4 GB server.

## Decision

- A single pnpm workspace for all apps and packages.
- Strict TypeScript everywhere.
- The shared Zod contract lives in `@vigia/shared`.
- One CI pipeline for the whole repository.

## Consequences

- One lockfile and one CI to maintain.
- A contract change breaks typecheck in every consumer at once.
- pnpm's strict `node_modules` stops code from importing undeclared dependencies.
- Cost: one shared toolchain upgrade affects every app.
