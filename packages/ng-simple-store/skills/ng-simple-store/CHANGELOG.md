# Changelog: ng-simple-store

Release notes for those who consume a version. The rules are in the `changelog` skill.

## Unreleased

## 0.1.1

### Changed

- **The skill stands on its own.** It holds the API table of `SimpleStore` (the members, their signatures and what
  each does), what the class leaves out, and its behaviour (no emission on the same state object, construction
  without an injection context, the reserved member names), instead of pointing to the package README. Its
  description now says what `SimpleStore` is (a stricter `ComponentStore` for agentic development, with no `updater`
  or `effect` and with protected state and writes) rather than calling it a `ComponentStore` with the state as a signal, and covers providing a
  store on a route and writing a `ComponentStore` store under the same rules.

### Removed

- **The testing section.** The skill no longer covers testing a store or a component that uses one.

## 0.1.0

### Added

- **Published to npm as `ng-simple-store`.** The skill ships in the npm package `ng-simple-store`; install it from there.
- **The `ng-simple-store` skill.** When a store fits (versus plain signals in a component), writing a store on
  `SimpleStore` (the state type, `computed` selectors, `select` for streams, methods that call `patchState`), async
  work with `rxMethod` of `@ngrx/signals`, providing a store at component, route or root level, and testing a store
  and a component that uses one. Install it by listing `ng-simple-store` in `devSkills` of the root `package.json` and running `install-package-skills`.
- **The same store on `ComponentStore`.** The skill shows that a store written for `SimpleStore` also runs on
  NgRx's `ComponentStore`, which does not enforce its rules, and how to keep them there by convention.
