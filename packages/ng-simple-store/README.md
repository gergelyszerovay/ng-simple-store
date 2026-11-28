# ng-simple-store

A small Angular store: one abstract class, `SimpleStore`, that holds a state of an object type, exposes it to its
subclass as a signal and as an observable, and lets the subclass replace or patch it. It is a stricter version of
NgRx's `ComponentStore` (see [Origin](#origin)), because agentic development needs stricter rules: there is no
`updater`, `effect`, `get` or `selectSignal`, and the state and its writes are `protected`, so what a coding agent
should not do is not there to be done, and the compiler, not a reviewer, keeps a store in shape.

```bash
npm i ng-simple-store
# or
pnpm add ng-simple-store
```

Peer dependencies: `@angular/core` 19 or later and `rxjs` 7.8 or later (below 8).

## An example store

```ts
import { Injectable, computed } from '@angular/core';
import { SimpleStore } from 'ng-simple-store';

export interface Todo {
  id: number;
  title: string;
  done: boolean;
}

interface TodosState {
  todos: Todo[];
  filter: 'all' | 'open' | 'done';
}

@Injectable()
export class TodosStore extends SimpleStore<TodosState> {
  // Signals for templates and other computeds.
  readonly filter = computed(() => this.state().filter);
  readonly visible = computed(() => {
    const { todos, filter } = this.state();
    return filter === 'all' ? todos : todos.filter((todo) => todo.done === (filter === 'done'));
  });
  // A stream, where RxJS needs one.
  readonly count$ = this.select((state) => state.todos.length);

  constructor() {
    super({ todos: [], filter: 'all' });
  }

  add(title: string): void {
    this.patchState((state) => ({
      todos: [...state.todos, { id: state.todos.length + 1, title, done: false }],
    }));
  }

  toggle(id: number): void {
    this.patchState((state) => ({
      todos: state.todos.map((todo) => (todo.id === id ? { ...todo, done: !todo.done } : todo)),
    }));
  }

  setFilter(filter: TodosState['filter']): void {
    this.patchState({ filter });
  }
}
```

Provide it where it lives. In a component's `providers` there is one store per component instance, and Angular
calls its `ngOnDestroy` when the component is destroyed:

```ts
@Component({
  selector: 'app-todos',
  providers: [TodosStore],
  template: `@for (todo of store.visible(); track todo.id) {
    <label
      ><input type="checkbox" [checked]="todo.done" (change)="store.toggle(todo.id)" />
      {{ todo.title }}</label
    >
  }`,
})
export class TodosComponent {
  protected readonly store = inject(TodosStore);
}
```

For one store per application, provide it at root level instead (`@Injectable({ providedIn: 'root' })`).

## The API

`SimpleStore<T extends object>` is abstract and has no Angular decorator: the subclass is marked `@Injectable()`.
Every member but `ngOnDestroy` is `protected`, so a component reads and does only what the subclass exposes.

| Member                                                                        | What it does                                                                                         |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `constructor(initialState: T)`                                                | The initial state is required.                                                                       |
| `protected readonly state: Signal<T>`                                         | The current state as a read-only signal.                                                             |
| `protected readonly state$: Observable<T>`                                    | The same state as a stream (`select((s) => s)`); a new subscriber receives the current state first.  |
| `protected setState(state: T \| ((state: T) => T)): void`                     | Replaces the state.                                                                                  |
| `protected patchState(patch: Partial<T> \| ((state: T) => Partial<T>)): void` | Merges a partial state into the state (shallow).                                                     |
| `protected select<R>(projector: (state: T) => R): Observable<R>`              | A projection: emits when the value changes (`===`), shares one subscription, replays its last value. |
| `ngOnDestroy(): void`                                                         | Completes `state$` and every `select` stream; a later `setState` or `patchState` is ignored.         |

- **Synchronous.** `setState` and `patchState` write the state in the same call, so `state()` and `state$` agree
  right after it, and a `computed` over `state` sees the new value at once. As in `ComponentStore`, writes go through
  RxJS's `queueScheduler`: a write made while subscribers are notified of another write (in a `subscribe` of
  `state$` or of a `select` stream) runs after that write, so the inner call returns before the state changes.
- **Same object, no emission.** `state$` is `select((s) => s)`: `setState` with the current state object emits
  nothing.
- **No injection context needed.** `state` is `toSignal` with `manualCleanup`, so a store can be constructed with
  `new` outside an injection context (not inside a `computed` or an `effect`, where `toSignal` refuses to run); only
  what the subclass injects needs one.
- **Reserved names.** The base class's private members are NgRx's: a subclass cannot have a member named
  `destroySubject$`, `destroy$`, `stateSubject$`, `updater`, `initState` or `get`.
- **Field initializers work.** The base constructor runs before the subclass's field initializers, so
  `computed(() => this.state().x)` and `this.select(...)` can be fields.
- **Selectors.** Use `computed(() => this.state().x)` for a signal; combine several with `computed`, or several
  streams with `combineLatest`. `select` takes one projector and compares with `===`; add RxJS operators after it
  for anything else.
- **Async work.** The package has no `effect`. Use `rxMethod` of `@ngrx/signals` (a dependency of your application)
  in a field initializer of the store: it runs in the store's injection context and unsubscribes when the store's
  injector is destroyed.

  ```ts
  readonly load = rxMethod<void>(
    pipe(
      switchMap(() => this.http.get<Todo[]>('/api/todos')),
      tap((todos) => this.patchState({ todos })),
    ),
  );
  ```

## A subset of `ComponentStore`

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

Pick `ComponentStore` when the application already depends on `@ngrx/component-store` or needs one of the members
`SimpleStore` leaves out; pick `SimpleStore` when the rules should hold without review.

## The agent skill

The package ships an agent skill, `ng-simple-store` ([skills/ng-simple-store/SKILL.md](skills/ng-simple-store/SKILL.md)),
that teaches a coding agent when a store fits, how to write and provide one, and how to run async work with
`rxMethod`. Install it with `install-package-skills` (`npm i -D install-package-skills`): list the package in
`devSkills` of the root `package.json` (`"devSkills": ["ng-simple-store"]`) and run `pnpm exec install-package-skills`, which copies it into `.claude/skills/`
and `.agents/skills/`.

## Origin

`SimpleStore` is a modified version of NgRx's `ComponentStore`, from
[modules/component-store/src/component-store.ts](https://github.com/ngrx/platform/blob/main/modules/component-store/src/component-store.ts)
of the `ngrx/platform` repository (MIT), as of commit `ddd9772e81e2` of its `main` branch. What changed:

- It is abstract and has no Angular decorator; the members other than `ngOnDestroy` are `protected`.
- The initial state is required by the constructor: no lazy initialization, no `INITIAL_STATE_TOKEN`, no "not
  initialized" error.
- `updater`, `get` and `destroy$` are `private`, used by `setState`, `patchState`, `select` and `state`.
- Left out: `effect`, `selectSignal`, selectors over several observables, the `debounce` and `equal` options of
  `select`, an observable argument of `patchState`, and the lifecycle hooks `OnStoreInit` and `OnStateInit`.

The rest is NgRx's code, trimmed, not rewritten: the state in a `ReplaySubject`, `state$` as `select((s) => s)`,
`state` through `toSignal`, writes through the `updater` on `queueScheduler`, and NgRx's comments and formatting, so
the source diffs against the original as deletions and a few keywords.

The NgRx copyright and permission notice is kept in the header of the source file and in [NOTICE.md](NOTICE.md).

## License

MIT ([LICENSE](LICENSE)). The parts derived from NgRx are under NgRx's MIT License ([NOTICE.md](NOTICE.md)).
