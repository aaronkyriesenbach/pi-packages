import type { KeybindingsManager, Theme } from '@earendil-works/pi-coding-agent';
import {
  matchesKey,
  truncateToWidth,
  wrapTextWithAnsi,
  type Component,
  type Focusable,
  type TUI,
} from '@earendil-works/pi-tui';

export type CommentExceptionDecision = 'approve' | 'deny' | 'requestChanges' | 'timeout' | 'cancel';

type SelectableDecision = Extract<CommentExceptionDecision, 'approve' | 'deny' | 'requestChanges'>;

export const REQUEST_COMMENT_EXCEPTION_CHOICES = {
  approve: 'Approve — let the comment land as written',
  deny: 'Deny — reject the request',
  requestChanges: 'Request changes — send feedback back to the agent',
} as const satisfies Record<SelectableDecision, string>;

export const COMMENT_EXCEPTION_OPTIONS: readonly {
  decision: SelectableDecision;
  label: string;
}[] = [
  { decision: 'approve', label: REQUEST_COMMENT_EXCEPTION_CHOICES.approve },
  { decision: 'deny', label: REQUEST_COMMENT_EXCEPTION_CHOICES.deny },
  { decision: 'requestChanges', label: REQUEST_COMMENT_EXCEPTION_CHOICES.requestChanges },
];

export interface CommentExceptionRequest {
  path: string;
  reason: string;
  edits: readonly { oldText: string; newText: string }[];
}

export interface CommentExceptionDialogOptions {
  request: CommentExceptionRequest;
  timeoutSeconds?: number | undefined;
  tui: Pick<TUI, 'requestRender'> & { terminal: Pick<TUI['terminal'], 'rows'> };
  theme: Pick<Theme, 'fg' | 'bold'>;
  keybindings: Pick<KeybindingsManager, 'matches'>;
  done: (decision: CommentExceptionDecision) => void;
}

interface Layout {
  header: string[];
  body: string[];
  footer: string[];
  bodyHeight: number;
  maxScroll: number;
}

const SCREEN_FRACTION = 0.8;
const MIN_DIALOG_HEIGHT = 14;
const MIN_BODY_HEIGHT = 3;
const DEFAULT_WIDTH = 80;
const TEXT_INDENT = 4;

export class CommentExceptionDialog implements Component, Focusable {
  private readonly options: CommentExceptionDialogOptions;
  private hasFocus = false;
  private interacted = false;
  private finished = false;
  private remainingSeconds: number | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private selectedIndex = 0;
  private scrollOffset = 0;
  private lastWidth = DEFAULT_WIDTH;

  constructor(options: CommentExceptionDialogOptions) {
    this.options = options;
    const seconds = options.timeoutSeconds;
    this.remainingSeconds = seconds !== undefined && seconds > 0 ? Math.ceil(seconds) : undefined;
  }

  get focused(): boolean {
    return this.hasFocus;
  }

  set focused(value: boolean) {
    this.hasFocus = value;
    this.syncTimer();
  }

  dispose(): void {
    this.stopTimer();
  }

  invalidate(): void {
    return undefined;
  }

  handleInput(data: string): void {
    if (this.finished) return;
    this.interacted = true;
    this.syncTimer();

    const { keybindings } = this.options;
    const layout = this.layout(this.lastWidth);
    const page = Math.max(1, layout.bodyHeight - 1);
    const half = Math.max(1, Math.floor(layout.bodyHeight / 2));

    if (keybindings.matches(data, 'tui.select.up') || data === 'k') {
      this.selectedIndex = Math.max(0, this.selectedIndex - 1);
    } else if (keybindings.matches(data, 'tui.select.down') || data === 'j') {
      this.selectedIndex = Math.min(COMMENT_EXCEPTION_OPTIONS.length - 1, this.selectedIndex + 1);
    } else if (keybindings.matches(data, 'tui.select.confirm') || data === '\n') {
      const selected = COMMENT_EXCEPTION_OPTIONS[this.selectedIndex];
      if (selected) this.finish(selected.decision);
      return;
    } else if (keybindings.matches(data, 'tui.select.cancel')) {
      this.finish('cancel');
      return;
    } else if (keybindings.matches(data, 'tui.select.pageUp')) {
      this.scrollBy(-page, layout);
    } else if (keybindings.matches(data, 'tui.select.pageDown')) {
      this.scrollBy(page, layout);
    } else if (matchesKey(data, 'ctrl+u')) {
      this.scrollBy(-half, layout);
    } else if (matchesKey(data, 'ctrl+d')) {
      this.scrollBy(half, layout);
    } else if (matchesKey(data, 'home')) {
      this.scrollOffset = 0;
    } else if (matchesKey(data, 'end')) {
      this.scrollOffset = layout.maxScroll;
    }
    this.options.tui.requestRender();
  }

  render(width: number): string[] {
    this.lastWidth = width;
    const layout = this.layout(width);
    this.scrollOffset = Math.min(this.scrollOffset, layout.maxScroll);
    const { theme } = this.options;

    const start = this.scrollOffset;
    const end = Math.min(start + layout.bodyHeight, layout.body.length);
    const visibleBody = layout.body.slice(start, end);
    const lines = [...layout.header, ...visibleBody];

    if (layout.maxScroll > 0) {
      const up = start > 0 ? '↑' : ' ';
      const down = end < layout.body.length ? '↓' : ' ';
      lines.push(
        theme.fg(
          'muted',
          `  ${up}${down} lines ${String(start + 1)}–${String(end)} of ${String(layout.body.length)}`,
        ),
      );
    }

    lines.push(...layout.footer);
    return lines.map((line) => truncateToWidth(line, width));
  }

  private finish(decision: CommentExceptionDecision): void {
    if (this.finished) return;
    this.finished = true;
    this.stopTimer();
    this.options.done(decision);
  }

  private scrollBy(delta: number, layout: Layout): void {
    this.scrollOffset = Math.max(0, Math.min(layout.maxScroll, this.scrollOffset + delta));
  }

  private syncTimer(): void {
    const shouldRun =
      this.hasFocus &&
      !this.interacted &&
      !this.finished &&
      this.remainingSeconds !== undefined &&
      this.remainingSeconds > 0;
    if (shouldRun && this.timer === undefined) {
      this.timer = setInterval(() => {
        this.tick();
      }, 1000);
    } else if (!shouldRun) {
      this.stopTimer();
    }
  }

  private stopTimer(): void {
    if (this.timer === undefined) return;
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private tick(): void {
    if (this.remainingSeconds === undefined) return;
    this.remainingSeconds -= 1;
    this.options.tui.requestRender();
    if (this.remainingSeconds <= 0) this.finish('timeout');
  }

  private layout(width: number): Layout {
    const { theme, tui } = this.options;
    const header = this.headerLines(width);
    const body = this.bodyLines(width);
    const footer = [
      '',
      ...COMMENT_EXCEPTION_OPTIONS.map((option, index) =>
        index === this.selectedIndex
          ? theme.fg('accent', `→ ${option.label}`)
          : `  ${theme.fg('text', option.label)}`,
      ),
      theme.fg('dim', this.hintText(body.length)),
      theme.fg('border', '─'.repeat(width)),
    ];

    const budget = Math.max(MIN_DIALOG_HEIGHT, Math.floor(tui.terminal.rows * SCREEN_FRACTION));
    const available = budget - header.length - footer.length;
    const fits = body.length <= available;
    const bodyHeight = fits ? body.length : Math.max(MIN_BODY_HEIGHT, available - 1);
    const maxScroll = fits ? 0 : body.length - bodyHeight;
    return { header, body, footer, bodyHeight, maxScroll };
  }

  private hintText(bodyLength: number): string {
    const scrollHint = bodyLength > MIN_BODY_HEIGHT ? '  PgUp/PgDn scroll' : '';
    return `  ↑↓ select  enter confirm  esc cancel${scrollHint}`;
  }

  private headerLines(width: number): string[] {
    const { theme, request } = this.options;
    const countdown =
      this.remainingSeconds !== undefined && !this.interacted
        ? ` (${String(Math.max(0, this.remainingSeconds))}s)`
        : '';
    return [
      theme.fg('border', '─'.repeat(width)),
      theme.fg('accent', theme.bold(` Comment exception requested${countdown}`)),
      theme.fg('muted', ` ${request.path}`),
    ];
  }

  private bodyLines(width: number): string[] {
    const { theme, request } = this.options;
    const lines: string[] = [];
    const section = (label: string, text: string, color: 'text' | 'muted'): void => {
      lines.push(theme.fg('accent', ` ${label}`));
      for (const line of wrapBlock(text, width - TEXT_INDENT - 1)) {
        lines.push(`${' '.repeat(TEXT_INDENT)}${theme.fg(color, line)}`);
      }
    };

    section('Reason', request.reason, 'text');
    request.edits.forEach((edit, index) => {
      lines.push('');
      lines.push(theme.bold(` Edit ${String(index + 1)} of ${String(request.edits.length)}`));
      section('Current text', edit.oldText, 'muted');
      section('Requested text', edit.newText, 'text');
    });
    return lines;
  }
}

function wrapBlock(text: string, width: number): string[] {
  const safeWidth = Math.max(1, width);
  if (text === '') return ['(empty)'];
  return text
    .replaceAll('\t', '  ')
    .split('\n')
    .flatMap((line) => (line === '' ? [''] : wrapTextWithAnsi(line, safeWidth)));
}
