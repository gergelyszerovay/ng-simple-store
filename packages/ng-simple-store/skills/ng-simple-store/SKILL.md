---
name: ng-simple-store
description: Write and provide an Angular store that extends `SimpleStore` of `ng-simple-store`, a stricter version of NgRx's `ComponentStore` for agentic development, where the rules have to be enforced by the type system rather than by review: no `updater`, `effect`, `get` or `selectSignal`, and the state, its signal and stream, and the writes are all `protected`. Use when deciding whether a component needs a store or plain signals, writing a store class (state type, `computed` selectors, `select` streams, methods that call `setState` or `patchState`), running async work in a store with `rxMethod` of `@ngrx/signals`, providing a store at component, route or root level, or writing a `ComponentStore` store under the same rules.
metadata:
  version: '0.1.1'
---

# Skill: ng-simple-store

`SimpleStore<T extends object>` of `ng-simple-store` is an abstract base class for a small Angular store, a
stricter, reduced copy of NgRx's `ComponentStore`. It is stricter because agentic development needs stricter rules:
what a coding agent should not do (an `updater` or `effect`, a component writing the state) is not there to be
done, so the compiler, not a reviewer, keeps the store in shape. It holds a state of the object type `T`, gives the subclass that
state as a signal (`this.state`) and as a stream (`this.state$`), and lets it replace (`setState`) or merge
(`patchState`) the state. Every member but `ngOnDestroy` is `protected`: a component sees only what the subclass
exposes.

```bash
npm i ng-simple-store
```

Peer dependencies: `@angular/core` 19 or later and `rxjs` 7.8 or later (below 8). Import it with
`import { SimpleStore } from 'ng-simple-store';`, the package's only export.

## The API

The class has no Angular decorator: mark the subclass `@Injectable()` (or `@Injectable({ providedIn: 'root' })`).

| Member                                                                        | What it does                                                                                         |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `constructor(initialState: T)`                                                | The initial state is required.                                                                       |
| `protected readonly state: Signal<T>`                                         | The current state as a read-only signal.                                                             |
| `protected readonly state$: Observable<T>`                                    | The same state as a stream (`select((s) => s)`); a new subscriber receives the current state first.  |
| `protected setState(state: T \| ((state: T) => T)): void`                     | Replaces the state.                                                                                  |
| `protected patchState(patch: Partial<T> \| ((state: T) => Partial<T>)): void` | Merges a partial state into the state (shallow).                                                     |
| `protected select<R>(projector: (state: T) => R): Observable<R>`              | A projection: emits when the value changes (`===`), shares one subscription, replays its last value. |
| `ngOnDestroy(): void`                                                         | Completes `state$` and every `select` stream; a later `setState` or `patchState` is ignored.         |

- **Nothing else.** There is no `updater`, `effect`, `get`, `selectSignal`, `select` over several observables or with
  options (`debounce`, `equal`), `patchState` with an observable, lazy initialization, `INITIAL_STATE_TOKEN`, or
  lifecycle hooks (`OnStoreInit`, `OnStateInit`).
- **Same object, no emission.** `state$` is `select((s) => s)`: `setState` with the current state object emits
  nothing.
- **No injection context needed.** `state` is `toSignal` with `manualCleanup`, so a store can be constructed with
  `new` outside an injection context (but not inside a `computed` or an `effect`, where `toSignal` refuses to run);
  only what the subclass injects needs one.
- **Reserved names.** The base class has private members of these names, so a subclass cannot declare
  `destroySubject$`, `destroy$`, `stateSubject$`, `updater`, `initState` or `get`.

## When a store fits

| Use plain signals in the component                          | Use a store                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- |
| One or two values that only its own template reads          | Several related values that change together (a list, its filter, its load status) |
| No async work, or one `httpResource`/`resource` call        | Async work that writes the state (loading, saving, polling) through `rxMethod`    |
| Nothing else needs the values                               | Child components, or several pages, share the state (inject the same store)       |
| The logic is a few lines and is tested through the template | The state changes are worth unit tests of their own, without a template           |

Do not add a store to hold one signal, and do not wrap a store around a single `httpResource`. When in doubt, start
with signals in the component and move them to a store when a second component or an async flow needs them.

## Writing a store

```ts
import { Injectable, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SimpleStore } from 'ng-simple-store';

export interface Todo {
  id: number;
  title: string;
  done: boolean;
}

interface TodosState {
  todos: Todo[];
  filter: 'all' | 'open' | 'done';
  status: 'idle' | 'loading' | 'error';
}

const initialState: TodosState = { todos: [], filter: 'all', status: 'idle' };

@Injectable()
export class TodosStore extends SimpleStore<TodosState> {
  readonly #http = inject(HttpClient);

  readonly filter = computed(() => this.state().filter);
  readonly loading = computed(() => this.state().status === 'loading');
  readonly visible = computed(() => {
    const { todos, filter } = this.state();
    return filter === 'all' ? todos : todos.filter((todo) => todo.done === (filter === 'done'));
  });

  constructor() {
    super(initialState);
  }

  setFilter(filter: TodosState['filter']): void {
    this.patchState({ filter });
  }

  toggle(id: number): void {
    this.patchState((state) => ({
      todos: state.todos.map((todo) => (todo.id === id ? { ...todo, done: !todo.done } : todo)),
    }));
  }
}
```

- **The state type** is an interface of plain, immutable data: no class instances, no signals, no observables. Keep
  the initial state in a `const` beside it; pass it to `super(...)` (it is required).
- **Selectors are `computed` fields** over `this.state()`: `computed(() => this.state().filter)`. Derive from other
  computeds freely. The base constructor runs before the field initializers, so `this.state` already exists there.
- **`select` is for streams only**, where RxJS needs one (`this.select((state) => state.filter)` piped into a
  `switchMap`, or handed to an API that takes an observable). It emits on a change (`===`), shares one subscription
  and replays its last value. Do not expose both a signal and a stream of the same value without a reason.
- **Updaters are methods** named after what happens (`toggle`, `setFilter`, `loaded`), each one `patchState` (or
  `setState` to replace everything). Pass a function when the new value depends on the current one. Never mutate
  `this.state()`: build new arrays and objects.
- **Expose little.** Keep `state`, `state$`, `setState`, `patchState` and `select` protected (they are). Make the
  fields components read `readonly`, and give components methods, not a setter for the whole state.
- **Writes are synchronous.** After `patchState`, `this.state()` and every computed over it hold the new value at
  once. The one exception, as in `ComponentStore`: a write made inside a `subscribe` of `state$` or of a `select`
  stream runs after the write being notified, so do not read `this.state()` right after it there (derive with
  `computed` instead of writing from a subscription).
- **After `ngOnDestroy`** (the injector that provided the store is destroyed), `setState` and `patchState` are
  ignored, silently. Do not write from a callback that can outlive the store (a bare `setTimeout`, a `subscribe`
  without cleanup): the write is lost; use `rxMethod`, which is cleaned up with the store.

## Async work with `rxMethod`

The package has no `effect` or `updater`. Use `rxMethod` of `@ngrx/signals` (add `@ngrx/signals` to the
application's dependencies; this package does not depend on it), created in a **field initializer** of the store, which
is an injection context: it subscribes there and unsubscribes when the store's injector is destroyed.

```ts
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, pipe, switchMap, tap } from 'rxjs';

// inside TodosStore
readonly load = rxMethod<void>(
  pipe(
    tap(() => this.patchState({ status: 'loading' })),
    switchMap(() =>
      this.#http.get<Todo[]>('/api/todos').pipe(
        tap((todos) => this.patchState({ todos, status: 'idle' })),
        catchError(() => {
          this.patchState({ status: 'error' });
          return EMPTY;
        }),
      ),
    ),
  ),
);
```

- Call it with a value (`store.load()`), an observable or a signal (`store.search(this.query)`: it reruns when the
  signal changes). Pick the flattening operator for the case: `switchMap` for a search or a reload, `exhaustMap` for a
  submit button, `concatMap` for saves that must keep their order, `mergeMap` for independent requests.
- Catch errors inside the inner pipe (`catchError` returning `EMPTY`, or `tapResponse` of `@ngrx/operators`), so one
  failed request does not end the method.
- Create an `rxMethod` in a field initializer (or in the constructor), never inside a method: a method runs later,
  outside the injection context, and `rxMethod` there fails unless it is given an `injector`.

## The same store on `ComponentStore`

`SimpleStore` is a subset of NgRx's `ComponentStore`: every member it has, `ComponentStore` has too, with the same
name and meaning (`state`, `state$`, `setState`, `patchState`, a one-projector `select`, `ngOnDestroy`). So the same
store can be built on `ComponentStore` of `@ngrx/component-store` instead: change `extends SimpleStore<TodosState>` to
`extends ComponentStore<TodosState>`, and the constructor, the `computed` selectors, `select`, `patchState` and
`rxMethod` stay as they are.

The difference is what is enforced. On `ComponentStore` the rules of `SimpleStore` are a convention only, kept by
review:

| Rule                                                           | `SimpleStore`                             | `ComponentStore`                                                 |
| -------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------- |
| No `updater`, no `effect` (async work is `rxMethod`)           | they do not exist                         | both exist and can be used                                       |
| A component cannot read or write the state directly            | `state`, `state$`, writes are `protected` | `state`, `state$`, `setState`, `patchState`, `select` are public |
| No `get()`, no `selectSignal` (use `this.state()`, `computed`) | they do not exist                         | both exist                                                       |
| The initial state is given in the constructor                  | required                                  | optional (lazy initialization, `INITIAL_STATE_TOKEN`)            |
| No lifecycle hooks                                             | none                                      | `OnStoreInit`, `OnStateInit`                                     |

When a project already uses `ComponentStore`, write its stores in this shape anyway: no `updater` or `effect`
(use `rxMethod`), no public reads or writes of the state from components (expose `computed` signals, `select`
streams and methods), no `get()` or `selectSignal`, the initial state in the constructor, no lifecycle hooks. Nothing
stops a change from breaking these there, so say so in review.

Pick `ComponentStore` when the application already depends on `@ngrx/component-store` or needs one of the members
`SimpleStore` leaves out; pick `SimpleStore` when the rules should hold without review.

## Providing a store

- **Component level** (the usual case): `providers: [TodosStore]` in the component. Each component instance gets its
  own store; its children `inject(TodosStore)` and get the same one; Angular calls `ngOnDestroy` with the component.
- **Root level**: `@Injectable({ providedIn: 'root' })` on the subclass, for state shared by the whole application.
  It lives as long as the application.
- **A route**: `providers: [TodosStore]` on a route, for state shared by the pages under it.

In the component, inject it and read its signals in the template:

```ts
@Component({
  selector: 'app-todos',
  providers: [TodosStore],
  template: `
    @if (store.loading()) {
      <p>Loading…</p>
    }
    @for (todo of store.visible(); track todo.id) {
      <label
        ><input type="checkbox" [checked]="todo.done" (change)="store.toggle(todo.id)" />
        {{ todo.title }}</label
      >
    }
  `,
})
export class TodosComponent {
  protected readonly store = inject(TodosStore);

  constructor() {
    this.store.load();
  }
}
```
