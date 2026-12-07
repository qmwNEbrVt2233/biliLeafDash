export type StateHookType = "enter" | "leave" | "update";

type StateHookCallback<TState extends string> = (state: TState) => void;

interface StateHooks<TState extends string> {
  enter: StateHookCallback<TState>[];
  leave: StateHookCallback<TState>[];
  update: StateHookCallback<TState>[];
}

interface StateTransition<TState extends string> {
  nextState: TState;
  condition: () => boolean;
}

export class StateMachine<TState extends string> {
  public currentState: TState;
  public readonly states: readonly TState[];

  private readonly hookMap: Partial<Record<TState, StateHooks<TState>>> = {};
  private readonly conditionMap: Partial<
    Record<TState, StateTransition<TState>[]>
  > = {};

  constructor(states: readonly TState[]) {
    this.states = states;
    this.currentState = states[0];
  }

  public addHook(
    state: TState,
    hookType: StateHookType,
    callback: StateHookCallback<TState>,
  ): void {
    if (!this.hookMap[state]) {
      this.hookMap[state] = { enter: [], leave: [], update: [] };
    }
    this.hookMap[state]![hookType].push(callback);
  }

  public addCondition(
    fromState: TState,
    toState: TState,
    condition: () => boolean,
  ): void {
    if (!this.conditionMap[fromState]) {
      this.conditionMap[fromState] = [];
    }
    this.conditionMap[fromState]!.push({ nextState: toState, condition });
  }

  public changeState(nextState: TState): void {
    const prevState = this.currentState;
    this.hookMap[prevState]?.leave.forEach((cb) => cb(nextState));
    this.currentState = nextState;
    this.hookMap[nextState]?.enter.forEach((cb) => cb(prevState));
  }

  public update(): void {
    const transitions = this.conditionMap[this.currentState];
    if (transitions) {
      for (const { nextState, condition } of transitions) {
        if (condition()) {
          this.changeState(nextState);
          break;
        }
      }
    }
    this.hookMap[this.currentState]?.update.forEach((cb) =>
      cb(this.currentState),
    );
  }
}
