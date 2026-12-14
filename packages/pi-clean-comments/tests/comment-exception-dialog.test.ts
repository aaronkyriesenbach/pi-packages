import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { matchesKey, visibleWidth, type KeyId } from '@earendil-works/pi-tui';

import {
  CommentExceptionDialog,
  type CommentExceptionDecision,
  type CommentExceptionDialogOptions,
} from '../extensions/comment-exception-dialog.js';

const UP = '\x1b[A';
const DOWN = '\x1b[B';
const PAGE_UP = '\x1b[5~';
const PAGE_DOWN = '\x1b[6~';
const HOME = '\x1b[H';
const END = '\x1b[F';
const ENTER = '\r';
const ESCAPE = '\x1b';

const KEYBINDINGS: Record<string, KeyId[]> = {
  'tui.select.up': ['up'],
  'tui.select.down': ['down'],
  'tui.select.pageUp': ['pageUp'],
  'tui.select.pageDown': ['pageDown'],
  'tui.select.confirm': ['enter'],
  'tui.select.cancel': ['escape'],
};

function numberedLines(count: number): string {
  return Array.from({ length: count }, (_, index) => `// line ${String(index + 1)}`).join('\n');
}

interface Harness {
  dialog: CommentExceptionDialog;
  done: ReturnType<typeof vi.fn<(decision: CommentExceptionDecision) => void>>;
  requestRender: ReturnType<typeof vi.fn>;
}

function buildDialog(overrides: Partial<CommentExceptionDialogOptions> = {}, rows = 40): Harness {
  const done = vi.fn<(decision: CommentExceptionDecision) => void>();
  const requestRender = vi.fn();
  const dialog = new CommentExceptionDialog({
    request: {
      path: 'src/foo.ts',
      reason: 'Documents a non-obvious workaround.',
      edits: [{ oldText: '// old', newText: '// new' }],
    },
    tui: { requestRender, terminal: { rows } },
    theme: {
      fg: (_color: string, text: string): string => text,
      bold: (text: string): string => text,
    },
    keybindings: {
      matches: (data: string, id: string): boolean =>
        (KEYBINDINGS[id] ?? []).some((key) => matchesKey(data, key)),
    },
    done,
    ...overrides,
  });
  return { dialog, done, requestRender };
}

function visibleText(dialog: CommentExceptionDialog, width = 80): string {
  return dialog.render(width).join('\n');
}

function expectDecision(done: Harness['done'], expected: CommentExceptionDecision): void {
  expect(done).toHaveBeenCalledTimes(1);
  expect(done).toHaveBeenCalledWith(expected);
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CommentExceptionDialog countdown', () => {
  it('does not start counting until the dialog is focused', () => {
    const { dialog, done } = buildDialog({ timeoutSeconds: 30 });

    vi.advanceTimersByTime(120_000);

    expect(done).not.toHaveBeenCalled();
    expect(visibleText(dialog)).toContain('(30s)');
  });

  it('times out once it has been focused for the full duration', () => {
    const { dialog, done } = buildDialog({ timeoutSeconds: 30 });
    dialog.focused = true;

    vi.advanceTimersByTime(29_000);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);

    expectDecision(done, 'timeout');
  });

  it('shows the remaining seconds and requests a render on each tick', () => {
    const { dialog, requestRender } = buildDialog({ timeoutSeconds: 30 });
    dialog.focused = true;

    vi.advanceTimersByTime(5_000);

    expect(visibleText(dialog)).toContain('(25s)');
    expect(requestRender).toHaveBeenCalledTimes(5);
  });

  it('pauses while another dialog covers it and resumes with the time left', () => {
    const { dialog, done } = buildDialog({ timeoutSeconds: 30 });
    dialog.focused = true;
    vi.advanceTimersByTime(10_000);

    dialog.focused = false;
    vi.advanceTimersByTime(600_000);
    expect(done).not.toHaveBeenCalled();
    expect(visibleText(dialog)).toContain('(20s)');

    dialog.focused = true;
    vi.advanceTimersByTime(19_000);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);

    expectDecision(done, 'timeout');
  });

  it.each([
    ['a selection move', DOWN],
    ['a scroll key', PAGE_DOWN],
    ['an unrelated key', 'x'],
  ])('stops for good on the first interaction (%s)', (_name, key) => {
    const { dialog, done } = buildDialog({ timeoutSeconds: 30 });
    dialog.focused = true;
    vi.advanceTimersByTime(5_000);

    dialog.handleInput(key);
    vi.advanceTimersByTime(600_000);

    expect(done).not.toHaveBeenCalled();
    expect(visibleText(dialog)).not.toMatch(/\(\d+s\)/);

    dialog.focused = false;
    dialog.focused = true;
    vi.advanceTimersByTime(600_000);
    expect(done).not.toHaveBeenCalled();
  });

  it.each([[undefined], [0]])('never times out when the timeout is %s', (timeoutSeconds) => {
    const { dialog, done } = buildDialog({ timeoutSeconds });
    dialog.focused = true;

    vi.advanceTimersByTime(3_600_000);

    expect(done).not.toHaveBeenCalled();
    expect(visibleText(dialog)).not.toMatch(/\(\d+s\)/);
  });

  it('stops its timer when disposed', () => {
    const { dialog, done } = buildDialog({ timeoutSeconds: 30 });
    dialog.focused = true;

    dialog.dispose();
    vi.advanceTimersByTime(60_000);

    expect(done).not.toHaveBeenCalled();
  });
});

describe('CommentExceptionDialog decisions', () => {
  it('approves by default on enter', () => {
    const { dialog, done } = buildDialog();

    dialog.handleInput(ENTER);

    expectDecision(done, 'approve');
  });

  it.each<[string[], CommentExceptionDecision]>([
    [[DOWN], 'deny'],
    [[DOWN, DOWN], 'requestChanges'],
    [[DOWN, DOWN, DOWN, DOWN], 'requestChanges'],
    [[DOWN, UP], 'approve'],
    [[UP], 'approve'],
    [['j', 'j', 'k'], 'deny'],
  ])('moves the selection with %j', (keys, expected) => {
    const { dialog, done } = buildDialog();

    for (const key of keys) dialog.handleInput(key);
    dialog.handleInput(ENTER);

    expectDecision(done, expected);
  });

  it('cancels on escape', () => {
    const { dialog, done } = buildDialog();

    dialog.handleInput(ESCAPE);

    expectDecision(done, 'cancel');
  });

  it('ignores input after it has finished', () => {
    const { dialog, done } = buildDialog();

    dialog.handleInput(ENTER);
    dialog.handleInput(ESCAPE);

    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe('CommentExceptionDialog rendering', () => {
  it('shows the path, reason and every edit', () => {
    const { dialog } = buildDialog({
      request: {
        path: 'src/foo.ts',
        reason: 'Because reasons.',
        edits: [
          { oldText: '// old one', newText: '// new one' },
          { oldText: '// old two', newText: '// new two' },
        ],
      },
    });

    const text = visibleText(dialog);

    expect(text).toContain('src/foo.ts');
    expect(text).toContain('Because reasons.');
    expect(text).toContain('Edit 1 of 2');
    expect(text).toContain('Edit 2 of 2');
    expect(text).toContain('// old two');
    expect(text).toContain('// new two');
    expect(text).not.toMatch(/lines \d+–\d+ of/);
  });

  it('marks an empty side of an edit', () => {
    const { dialog } = buildDialog({
      request: { path: 'a.ts', reason: 'r', edits: [{ oldText: '', newText: '// added' }] },
    });

    expect(visibleText(dialog)).toContain('(empty)');
  });

  it('never renders a line wider than the viewport', () => {
    const { dialog } = buildDialog({
      request: {
        path: 'a.ts',
        reason: 'word '.repeat(80),
        edits: [{ oldText: 'x'.repeat(300), newText: `\t${'y'.repeat(300)}` }],
      },
    });

    for (const line of dialog.render(60)) {
      expect(visibleWidth(line)).toBeLessThanOrEqual(60);
    }
  });
});

describe('CommentExceptionDialog long comments', () => {
  const longRequest = {
    path: 'src/foo.ts',
    reason: 'Several explanatory comments across one change.',
    edits: [{ oldText: '// old', newText: numberedLines(200) }],
  };

  it('keeps the dialog within the screen and the choices visible', () => {
    const { dialog } = buildDialog({ request: longRequest }, 30);

    const lines = dialog.render(80);
    const text = lines.join('\n');

    expect(lines.length).toBeLessThanOrEqual(24);
    expect(text).toContain('Approve');
    expect(text).toContain('Deny');
    expect(text).toContain('Request changes');
    expect(text).toMatch(/lines 1–\d+ of \d+/);
    expect(text).not.toContain('// line 200');
  });

  it('scrolls a page at a time and clamps at both ends', () => {
    const { dialog } = buildDialog({ request: longRequest }, 30);
    const firstPage = visibleText(dialog);

    dialog.handleInput(PAGE_DOWN);
    const secondPage = visibleText(dialog);
    expect(secondPage).not.toBe(firstPage);
    expect(secondPage).not.toMatch(/lines 1–/);

    dialog.handleInput(PAGE_UP);
    dialog.handleInput(PAGE_UP);
    expect(visibleText(dialog)).toBe(firstPage);

    for (let i = 0; i < 100; i++) dialog.handleInput(PAGE_DOWN);
    const lastPage = visibleText(dialog);
    expect(lastPage).toContain('// line 200');
    expect(lastPage).toMatch(/lines \d+–(\d+) of \1/);
  });

  it('jumps to the end and back to the start', () => {
    const { dialog } = buildDialog({ request: longRequest }, 30);
    const firstPage = visibleText(dialog);

    dialog.handleInput(END);
    expect(visibleText(dialog)).toContain('// line 200');

    dialog.handleInput(HOME);
    expect(visibleText(dialog)).toBe(firstPage);
  });

  it('scrolls without moving the choice selection', () => {
    const { dialog, done } = buildDialog({ request: longRequest }, 30);

    dialog.handleInput(PAGE_DOWN);
    dialog.handleInput(ENTER);

    expectDecision(done, 'approve');
  });

  it('re-clamps the scroll position when the terminal grows', () => {
    const rows = { value: 30 };
    const { dialog } = buildDialog(
      {
        request: longRequest,
        tui: {
          requestRender: vi.fn(),
          terminal: {
            get rows(): number {
              return rows.value;
            },
          },
        },
      },
      30,
    );
    dialog.render(80);
    dialog.handleInput(END);

    rows.value = 400;

    const text = visibleText(dialog);
    expect(text).toContain('// line 1\n');
    expect(text).toContain('// line 200');
    expect(text).not.toMatch(/lines \d+–\d+ of/);
  });
});
