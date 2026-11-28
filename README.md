# ng-simple-store

**A small Angular store, a stricter version of NgRx's `ComponentStore` for agentic development.** Agentic
development needs stricter rules: `SimpleStore` has no `updater`, `effect`, `get` or `selectSignal`, so what a coding
agent should not do is not there to be done, and the compiler, not a reviewer, keeps a store in shape.

Subclass `SimpleStore`, give it an initial state, and write methods that call `patchState`. Components read the state
as a signal (`computed(() => this.state().items)`) or as an observable (`select`), and only through what the subclass
exposes: every member of the base class but `ngOnDestroy` is `protected`.

```ts
import { Injectable, computed } from '@angular/core';
import { SimpleStore } from 'ng-simple-store';

interface CounterState {
  count: number;
}

@Injectable()
export class CounterStore extends SimpleStore<CounterState> {
  readonly count = computed(() => this.state().count);
  readonly count$ = this.select((state) => state.count);

  constructor() {
    super({ count: 0 });
  }

  increment(): void {
    this.patchState((state) => ({ count: state.count + 1 }));
  }
}
```

Provide it in a component's `providers` (it is destroyed with the component) or at root level.

## Install

```bash
npm i ng-simple-store
# or
pnpm add ng-simple-store
```

Angular 19 or later and RxJS 7.8 are peer dependencies.

## Documentation

The API and an example store are in
[packages/ng-simple-store/README.md](packages/ng-simple-store/README.md). The package also ships an agent skill,
`ng-simple-store` ([packages/ng-simple-store/skills/ng-simple-store/SKILL.md](packages/ng-simple-store/skills/ng-simple-store/SKILL.md)),
that teaches a coding agent when a store fits, how to write and provide one, and how to run async work with
`rxMethod`.

## A subset of `ComponentStore`

`SimpleStore` is a subset of NgRx's `ComponentStore`: every member it has, `ComponentStore` has too, with the same
name and meaning (`state`, `state$`, `setState`, `patchState`, a one-projector `select`, `ngOnDestroy`). So the same
store can be built on `ComponentStore` of `@ngrx/component-store` instead: change `extends SimpleStore<CounterState>` to
`extends ComponentStore<CounterState>`, and the constructor, the `computed` selectors, `select` and `patchState` stay as they are.

The difference is what is enforced. On `ComponentStore` the rules of `SimpleStore` are a convention only, kept by
review:

| Rule                                                           | `SimpleStore`                             | `ComponentStore`                                                 |
| -------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------- |
| No `updater`, no `effect` (async work is `rxMethod`)           | they do not exist                         | both exist and can be used                                       |
| A component cannot read or write the state directly            | `state`, `state$`, writes are `protected` | `state`, `state$`, `setState`, `patchState`, `select` are public |
| No `get()`, no `selectSignal` (use `this.state()`, `computed`) | they do not exist                         | both exist                                                       |
| The initial state is given in the constructor                  | required                                  | optional (lazy initialization, `INITIAL_STATE_TOKEN`)            |
| No lifecycle hooks                                             | none                                      | `OnStoreInit`, `OnStateInit`                                     |

Pick `ComponentStore` when the application already depends on `@ngrx/component-store` or needs one of the members
`SimpleStore` leaves out; pick `SimpleStore` when the rules should hold without review.

## Origin

`SimpleStore` is a trimmed copy of NgRx's
[`ComponentStore`](https://github.com/ngrx/platform/blob/main/modules/component-store/src/component-store.ts) (MIT),
with NgRx's copyright notice kept in the source.

## Repository layout

| Path                        | What it holds                                                   |
| --------------------------- | --------------------------------------------------------------- |
| `packages/ng-simple-store/` | The package: `SimpleStore`, its specs, its README and the skill |

## License

MIT, see [LICENSE](LICENSE).

## About this repository

This repository is a read-only copy of the `ng-simple-store` part of a private repository, made at each release. It holds the source of the version 0.1.1.

| Package | Version | Folder |
| ------- | ------- | ------ |
| `ng-simple-store` | 0.1.1 | `packages/ng-simple-store` |

The packages are published to npm from the maintainer's machine, from the tagged commit `v<version>` of this repository.

This repository has no lockfile: a lockfile made by the private repository would name its private registry. Install with `pnpm install`; the packages of this repository link to each other as a workspace.

- [CHANGELOG.md](CHANGELOG.md): what changed in each release
