# Drudgery's Downfall

A web app that turns doing tasks and brainstorming into an adventure.

## Prerequisites

- [mise](https://mise.jdx.dev/)
- Docker with Compose, running

## Set up

From the repository root, run:

```sh
mise trust
mise install
mise run setup
```

## Start

```sh
mise run dev
```

The site runs at <http://localhost:3000>. To sign in, run `mise run sign-in-link` in a second terminal and open the link it prints.

For tests, migrations, CI and operations, see [docs/development.md](docs/development.md).
