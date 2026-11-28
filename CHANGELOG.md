# Changelog: ng-simple-store

Release notes of the ng-simple-store group, one section per release, generated from the changelogs of its packages by `release-changelog --group`. Do not edit it by hand.

## Unreleased

## 0.1.1

### Added

- **ng-simple-store: Skills in this release.** ng-simple-store 0.1.1.
- **ng-simple-store: A `LICENSE` file (MIT).** The package ships the MIT licence text beside `NOTICE.md`.

## 0.1.0

### Added

- **ng-simple-store: Published to npm as `ng-simple-store`.** `npm i ng-simple-store`, `import { SimpleStore } from 'ng-simple-store'`.

- **ng-simple-store: Skills in this release.** ng-simple-store 0.1.0 (new).

- **ng-simple-store: `SimpleStore`, a small Angular store.** An abstract class modified from NgRx's `ComponentStore`: the initial
  state in the constructor, the state as a read-only signal (`state`) and as a stream (`state$`), `setState`,
  `patchState` and `select` for the subclass (all `protected`), and `ngOnDestroy`, after which writes are ignored.
  The code is NgRx's, trimmed: writes run on `queueScheduler` as in `ComponentStore`, and `state` is a `toSignal`
  that needs no injection context. Angular 19 or later and RxJS 7.8 are peer dependencies; NgRx's licence notice
  ships as `NOTICE.md`.

- **ng-simple-store: A subset of `ComponentStore`.** The README says so, and that the same store can be built on NgRx's
  `ComponentStore`, where its rules (no `updater` or `effect`, no public state) are not enforced.
