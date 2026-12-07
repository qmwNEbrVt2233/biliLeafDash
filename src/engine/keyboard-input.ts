export type KeyboardHandler = (event: KeyboardEvent) => void;

export class KeyboardInput {
  public readonly element: HTMLElement;
  public readonly keys: Record<string, boolean> = {};

  private keyDownHandlers: KeyboardHandler[] = [];
  private keyUpHandlers: KeyboardHandler[] = [];
  private readonly handleKeyDown: (event: KeyboardEvent) => void;
  private readonly handleKeyUp: (event: KeyboardEvent) => void;

  constructor(element: HTMLElement) {
    this.element = element;
    element.tabIndex = 0;
    element.style.outline = "none";

    this.handleKeyDown = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        event.stopPropagation();
      }
      this.keys[event.key] = true;
      for (const handler of this.keyDownHandlers) {
        handler(event);
      }
    };

    this.handleKeyUp = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        event.stopPropagation();
      }
      this.keys[event.key] = false;
      for (const handler of this.keyUpHandlers) {
        handler(event);
      }
    };

    element.addEventListener("keydown", this.handleKeyDown, { capture: true });
    element.addEventListener("keyup", this.handleKeyUp, { capture: true });
  }

  public onKeyDown(handler: KeyboardHandler): () => void {
    this.keyDownHandlers.push(handler);
    return () => {
      this.keyDownHandlers = this.keyDownHandlers.filter((h) => h !== handler);
    };
  }

  public onKeyUp(handler: KeyboardHandler): () => void {
    this.keyUpHandlers.push(handler);
    return () => {
      this.keyUpHandlers = this.keyUpHandlers.filter((h) => h !== handler);
    };
  }

  public clearKeys(): void {
    for (const key of Object.keys(this.keys)) {
      this.keys[key] = false;
    }
  }

  public destroy(): void {
    this.element.removeEventListener("keydown", this.handleKeyDown, {
      capture: true,
    });
    this.element.removeEventListener("keyup", this.handleKeyUp, {
      capture: true,
    });
    this.keyDownHandlers = [];
    this.keyUpHandlers = [];
  }
}
