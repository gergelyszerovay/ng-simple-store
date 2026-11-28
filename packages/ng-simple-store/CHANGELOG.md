# Changelog: ng-simple-store

Release notes for those who consume a version. The rules are in the `changelog` skill.

## Unreleased

## 0.1.1

### Added

- **Skills in this release.** ng-simple-store 0.1.1.
- **A `LICENSE` file (MIT).** The package ships the MIT licence text beside `NOTICE.md`.

## 0.1.0

### Added

- **Published to npm as `ng-simple-store`.** `npm i ng-simple-store`, `import { SimpleStore } from 'ng-simple-store'`.
- **Skills in this release.** ng-simple-store 0.1.0 (new).
- **`SimpleStore`, a small Angular store.** An abstract class modified from NgRx's `ComponentStore`: the initial
  state in the constructor, the state as a read-only signal (`state`) and as a stream (`state$`), `setState`,
  `patchState` and `select` for the subclass (all `protected`), and `ngOnDestroy`, after which writes are ignored.
  The code is NgRx's, trimmed: writes run on `queueScheduler` as in `ComponentStore`, and `state` is a `toSignal`
  that needs no injection context. Angular 19 or later and RxJS 7.8 are peer dependencies; NgRx's licence notice
  ships as `NOTICE.md`.
- **A subset of `ComponentStore`.** The README says so, and that the same store can be built on NgRx's
  `ComponentStore`, where its rules (no `updater` or `effect`, no public state) are not enforced.
