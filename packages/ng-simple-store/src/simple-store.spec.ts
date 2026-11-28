import '@angular/compiler';
import {
  Component,
  Injectable,
  computed,
  inject,
  provideZonelessChangeDetection,
  type Signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { firstValueFrom, type Observable } from 'rxjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { SimpleStore } from './index.ts';

interface CounterState {
  count: number;
  label: string;
  tags: string[];
}

const initialState: CounterState = { count: 0, label: 'start', tags: ['a'] };

/** A store as a consumer writes one: it exposes what a component may read and do. */
class CounterStore extends SimpleStore<CounterState> {
  readonly count = computed(() => this.state().count);
  projections = 0;
  readonly count$ = this.select((state) => {
    this.projections += 1;
    return state.count;
  });

  constructor(state: CounterState = initialState) {
    super(state);
  }

  // The protected members, opened for the specs.
  current(): CounterState {
    return this.state();
  }
  stream(): Observable<CounterState> {
    return this.state$;
  }
  replace(state: CounterState | ((state: CounterState) => CounterState)): void {
    this.setState(state);
  }
  patch(patch: Partial<CounterState> | ((state: CounterState) => Partial<CounterState>)): void {
    this.patchState(patch);
  }
  project<R>(projector: (state: CounterState) => R): Observable<R> {
    return this.select(projector);
  }
}

/** Collects what a stream emits and whether it completed. */
function record<T>(source: Observable<T>): {
  values: T[];
  done: () => boolean;
  stop: () => void;
} {
  const values: T[] = [];
  let completed = false;
  const subscription = source.subscribe({
    next: (value) => {
      values.push(value);
    },
    complete: () => {
      completed = true;
    },
  });
  return {
    values,
    done: () => completed,
    stop: () => {
      subscription.unsubscribe();
    },
  };
}

describe('SimpleStore', () => {
  it('the initial state is the state right after construction, in state() and on state$', async () => {
    const store = new CounterStore();

    expect(store.current()).toBe(initialState);
    expect(await firstValueFrom(store.stream())).toBe(initialState);
  });

  it('setState with a value replaces the state; with a function, receives the current state', () => {
    const store = new CounterStore();
    const next: CounterState = { count: 5, label: 'five', tags: [] };

    store.replace(next);
    expect(store.current()).toBe(next);

    let received: CounterState | undefined;
    store.replace((state) => {
      received = state;
      return { ...state, count: state.count + 1 };
    });
    expect(received).toBe(next);
    expect(store.current()).toEqual({ count: 6, label: 'five', tags: [] });
  });

  it('patchState with an object merges it shallowly; with a function, receives the current state', () => {
    const store = new CounterStore();

    store.patch({ count: 2 });
    expect(store.current()).toEqual({ count: 2, label: 'start', tags: ['a'] });
    expect(store.current().tags).toBe(initialState.tags);

    const before = store.current();
    let received: CounterState | undefined;
    store.patch((state) => {
      received = state;
      return { label: `${state.label}!` };
    });
    expect(received).toBe(before);
    expect(store.current()).toEqual({ count: 2, label: 'start!', tags: ['a'] });
  });

  it('state() and state$ agree synchronously after every write', () => {
    const store = new CounterStore();
    const stream = record(store.stream());

    store.patch({ count: 1 });
    expect(stream.values.at(-1)).toBe(store.current());
    store.replace({ count: 9, label: 'x', tags: [] });
    expect(stream.values.at(-1)).toBe(store.current());
    store.patch((state) => ({ count: state.count + 1 }));
    expect(stream.values.at(-1)).toBe(store.current());
    expect(stream.values.map((state) => state.count)).toEqual([0, 1, 9, 10]);
  });

  it('state$ does not emit when setState is given the current state object', () => {
    const store = new CounterStore();
    const stream = record(store.stream());

    store.replace(store.current());

    expect(stream.values).toEqual([initialState]);
  });

  it('a write made while subscribers are notified of another write runs after that write (queueScheduler)', () => {
    const store = new CounterStore();
    const seen: (number | string)[] = [];
    const stream = store.stream().subscribe((state) => {
      seen.push(state.count);
      if (state.count === 1) {
        store.patch({ count: 2 });
        seen.push(`inner patch returned, count ${String(store.current().count)}`);
      }
    });

    store.patch({ count: 1 });
    stream.unsubscribe();

    expect(seen).toEqual([0, 1, 'inner patch returned, count 1', 2]);
    expect(store.current().count).toBe(2);
  });

  it('state$ replays the current state to a late subscriber', () => {
    const store = new CounterStore();
    store.patch({ count: 3 });

    const late = record(store.stream());

    expect(late.values).toEqual([store.current()]);
  });

  it('select emits the projection, skips equal consecutive values, and replays the last value to a late subscriber', () => {
    const store = new CounterStore();
    const early = record(store.project((state) => state.count));

    store.patch({ label: 'other' });
    store.patch({ count: 1 });
    store.patch({ count: 1 });
    store.patch({ count: 2 });
    const firstOnShared = record(store.count$);
    // joins a stream that is already subscribed to the state: only the replay can give it a value
    const lateOnShared = record(store.count$);

    expect(early.values).toEqual([0, 1, 2]);
    expect(firstOnShared.values).toEqual([2]);
    expect(lateOnShared.values).toEqual([2]);
  });

  it('select subscribes to the state once however many subscribers it has, and unsubscribes when the last one leaves', () => {
    const store = new CounterStore();

    const first = record(store.count$);
    const second = record(store.count$);
    const third = record(store.count$);
    expect(store.projections).toBe(1);

    store.patch({ count: 1 });
    expect(store.projections).toBe(2);
    expect([first.values, second.values, third.values]).toEqual([
      [0, 1],
      [0, 1],
      [0, 1],
    ]);

    first.stop();
    second.stop();
    store.patch({ count: 2 });
    expect(store.projections).toBe(3);

    third.stop();
    store.patch({ count: 3 });
    expect(store.projections).toBe(3);
  });

  it('ngOnDestroy completes state$ and every select stream', () => {
    const store = new CounterStore();
    const stream = record(store.stream());
    const shared = record(store.count$);
    const own = record(store.project((state) => state.label));

    store.ngOnDestroy();

    expect([stream.done(), shared.done(), own.done()]).toEqual([true, true, true]);
    expect(record(store.stream()).done()).toBe(true);
  });

  it('setState and patchState after ngOnDestroy do not throw and do not change the state', () => {
    const store = new CounterStore();
    store.ngOnDestroy();
    let updaterCalled = false;

    expect(() => {
      store.replace({ count: 7, label: 'late', tags: [] });
      store.replace((state) => {
        updaterCalled = true;
        return { ...state, count: 8 };
      });
      store.patch({ count: 1 });
      store.patch((state) => ({ count: state.count + 1 }));
    }).not.toThrow();
    expect(updaterCalled).toBe(false);
    expect(store.current()).toBe(initialState);
  });

  it('a computed over state updates after patchState', () => {
    const store = new CounterStore();
    const doubled: Signal<number> = computed(() => store.count() * 2);
    expect([store.count(), doubled()]).toEqual([0, 0]);

    store.patch({ count: 4 });

    expect([store.count(), doubled()]).toEqual([4, 8]);
  });

  describe('with TestBed', () => {
    beforeAll(() => {
      TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    });

    it("a store provided in a component's providers is destroyed with the component (TestBed)", () => {
      // Decorators applied as functions: the specs run without a decorator transform.
      const ProvidedStore = Injectable()(class ProvidedStore extends CounterStore {});
      const Host = Component({
        selector: 'app-host',
        template: '{{ store.count() }}',
        providers: [ProvidedStore],
      })(
        class Host {
          readonly store = inject(ProvidedStore);
        },
      );
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
      const fixture = TestBed.createComponent(Host);
      const store = fixture.componentInstance.store;
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).textContent).toBe('0');
      const stream = record(store.stream());

      fixture.destroy();

      expect(stream.done()).toBe(true);
      store.patch({ count: 1 });
      expect(store.current()).toEqual(initialState);
    });
  });

  it('the members other than ngOnDestroy are not reachable from outside the class (@ts-expect-error)', () => {
    // Checked by the typecheck (tsc), not at run time: each line fails to compile without its
    // directive, and the function is never called.
    function fromOutside(store: CounterStore): unknown[] {
      const read: unknown[] = [];
      // @ts-expect-error state is protected
      read.push(store.state);
      // @ts-expect-error state$ is protected
      read.push(store.state$);
      // @ts-expect-error setState is protected
      store.setState(initialState);
      // @ts-expect-error patchState is protected
      store.patchState({ count: 1 });
      // @ts-expect-error select is protected
      void store.select((state) => state.count);
      store.ngOnDestroy();
      return read;
    }

    expect(fromOutside).toBeTypeOf('function');
  });
});
