import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  EditOperations,
  ExtensionContext,
  ExtensionUIContext,
} from '@earendil-works/pi-coding-agent';

import {
  createRequestCommentExceptionTool,
  REQUEST_COMMENT_EXCEPTION_CHOICES,
} from '../extensions/request-comment-exception.js';

const {
  approve: APPROVE,
  deny: DENY,
  requestChanges: REQUEST_CHANGES,
} = REQUEST_COMMENT_EXCEPTION_CHOICES;

function buildFakeOperations(fileContent: string): EditOperations & {
  writeFile: ReturnType<typeof vi.fn>;
} {
  return {
    access: vi.fn((): Promise<void> => Promise.resolve()),
    readFile: vi.fn((): Promise<Buffer> => Promise.resolve(Buffer.from(fileContent, 'utf-8'))),
    writeFile: vi.fn((): Promise<void> => Promise.resolve()),
  };
}

function buildFakeCtx(overrides: Partial<ExtensionContext> = {}): {
  ctx: ExtensionContext;
  select: ReturnType<typeof vi.fn>;
  input: ReturnType<typeof vi.fn>;
} {
  const select = vi.fn();
  const input = vi.fn();
  const ctx = {
    cwd: '/project',
    hasUI: true,
    ui: { select, confirm: vi.fn(), input, notify: vi.fn() },
    ...overrides,
  } as unknown as ExtensionContext;
  return { ctx, select, input };
}

function textOf(content: { type: string; text?: string }[]): string {
  const first = content[0];
  if (first?.type !== 'text' || !first.text) {
    throw new Error('expected text content');
  }
  return first.text;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('request_comment_exception', () => {
  it('rejects an empty reason before prompting the human', async () => {
    const operations = buildFakeOperations('// old\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, select } = buildFakeCtx();

    await expect(
      tool.execute(
        'call-1',
        { path: 'foo.ts', edits: [{ oldText: '// old', newText: '// new' }], reason: '   ' },
        undefined,
        undefined,
        ctx,
      ),
    ).rejects.toThrow(/non-empty reason/);

    expect(select).not.toHaveBeenCalled();
  });

  it('applies the edit through the built-in edit apply mechanism on approval', async () => {
    const operations = buildFakeOperations('// old\nconst x = 1;\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, select } = buildFakeCtx();
    select.mockResolvedValue(APPROVE);

    const result = await tool.execute(
      'call-1',
      {
        path: 'foo.ts',
        edits: [{ oldText: '// old', newText: '// old, kept on purpose' }],
        reason: 'This documents a non-obvious workaround.',
      },
      undefined,
      undefined,
      ctx,
    );

    expect(operations.writeFile).toHaveBeenCalledWith(
      expect.stringContaining('foo.ts'),
      '// old, kept on purpose\nconst x = 1;\n',
    );
    expect(textOf(result.content)).toMatch(/Successfully replaced/);
  });

  it('fails the same way the built-in edit tool fails on a stale oldText', async () => {
    const operations = buildFakeOperations('// something else entirely\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, select } = buildFakeCtx();
    select.mockResolvedValue(APPROVE);

    await expect(
      tool.execute(
        'call-1',
        { path: 'foo.ts', edits: [{ oldText: '// old', newText: '// new' }], reason: 'Needed.' },
        undefined,
        undefined,
        ctx,
      ),
    ).rejects.toThrow();

    expect(operations.writeFile).not.toHaveBeenCalled();
  });

  it('denies without mutating the file when the human denies', async () => {
    const operations = buildFakeOperations('// old\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, select } = buildFakeCtx();
    select.mockResolvedValue(DENY);

    const result = await tool.execute(
      'call-1',
      { path: 'foo.ts', edits: [{ oldText: '// old', newText: '// new' }], reason: 'Needed.' },
      undefined,
      undefined,
      ctx,
    );

    expect(textOf(result.content)).toMatch(/denied/i);
    expect(operations.writeFile).not.toHaveBeenCalled();
  });

  it('tells the agent to proceed without the comment when the human times out', async () => {
    vi.useFakeTimers();
    const operations = buildFakeOperations('// old\n');
    const tool = createRequestCommentExceptionTool({ operations, timeoutSeconds: 30 });
    const { ctx, select } = buildFakeCtx();
    select.mockImplementation(() => {
      vi.advanceTimersByTime(30_000);
      return Promise.resolve(undefined);
    });

    const result = await tool.execute(
      'call-1',
      { path: 'foo.ts', edits: [{ oldText: '// old', newText: '// new' }], reason: 'Needed.' },
      undefined,
      undefined,
      ctx,
    );
    vi.useRealTimers();

    expect(select).toHaveBeenCalledWith(expect.any(String), expect.any(Array), {
      timeout: 30_000,
    });
    expect(textOf(result.content)).toMatch(/didn't respond in time/i);
    expect(operations.writeFile).not.toHaveBeenCalled();
  });

  it('treats a dismissed dialog (no answer) the same as a denial', async () => {
    const operations = buildFakeOperations('// old\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, select } = buildFakeCtx();
    select.mockResolvedValue(undefined);

    const result = await tool.execute(
      'call-1',
      { path: 'foo.ts', edits: [{ oldText: '// old', newText: '// new' }], reason: 'Needed.' },
      undefined,
      undefined,
      ctx,
    );

    expect(textOf(result.content)).toMatch(/denied/i);
    expect(operations.writeFile).not.toHaveBeenCalled();
  });

  it('returns the human feedback text when changes are requested, without mutating the file', async () => {
    const operations = buildFakeOperations('// old\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, select, input } = buildFakeCtx();
    select.mockResolvedValue(REQUEST_CHANGES);
    input.mockResolvedValue('Trim this to one line.');

    const result = await tool.execute(
      'call-1',
      { path: 'foo.ts', edits: [{ oldText: '// old', newText: '// new' }], reason: 'Needed.' },
      undefined,
      undefined,
      ctx,
    );

    expect(textOf(result.content)).toContain('Trim this to one line.');
    expect(operations.writeFile).not.toHaveBeenCalled();
  });

  it('tells the agent to try again when changes are requested with no feedback text', async () => {
    const operations = buildFakeOperations('// old\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, select, input } = buildFakeCtx();
    select.mockResolvedValue(REQUEST_CHANGES);
    input.mockResolvedValue(undefined);

    const result = await tool.execute(
      'call-1',
      { path: 'foo.ts', edits: [{ oldText: '// old', newText: '// new' }], reason: 'Needed.' },
      undefined,
      undefined,
      ctx,
    );

    expect(textOf(result.content)).toMatch(/try again/i);
    expect(operations.writeFile).not.toHaveBeenCalled();
  });

  it('falls back to real filesystem operations when none are supplied', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pi-clean-comments-'));
    const filePath = join(dir, 'foo.ts');
    writeFileSync(filePath, '// old\nconst x = 1;\n', 'utf-8');
    try {
      const tool = createRequestCommentExceptionTool();
      const { ctx, select } = buildFakeCtx({ cwd: dir });
      select.mockResolvedValue(APPROVE);

      await tool.execute(
        'call-1',
        {
          path: 'foo.ts',
          edits: [{ oldText: '// old', newText: '// old, kept on purpose' }],
          reason: 'This documents a non-obvious workaround.',
        },
        undefined,
        undefined,
        ctx,
      );

      expect(readFileSync(filePath, 'utf-8')).toBe('// old, kept on purpose\nconst x = 1;\n');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('runs sequentially so only one request is on screen at a time', () => {
    const tool = createRequestCommentExceptionTool();

    expect(tool.executionMode).toBe('sequential');
  });
});

type DialogFactory = Parameters<ExtensionUIContext['custom']>[0];

function buildTuiCtx(): {
  ctx: ExtensionContext;
  custom: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  input: ReturnType<typeof vi.fn>;
} {
  const custom = vi.fn();
  const select = vi.fn();
  const input = vi.fn();
  const ctx = {
    cwd: '/project',
    hasUI: true,
    mode: 'tui',
    ui: { custom, select, input, confirm: vi.fn(), notify: vi.fn() },
  } as unknown as ExtensionContext;
  return { ctx, custom, select, input };
}

const SIMPLE_REQUEST = {
  path: 'foo.ts',
  edits: [{ oldText: '// old', newText: '// new' }],
  reason: 'Needed.',
};

describe('request_comment_exception in the TUI', () => {
  it('reviews through a custom component instead of a plain select', async () => {
    const operations = buildFakeOperations('// old\nconst x = 1;\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, custom, select } = buildTuiCtx();
    custom.mockResolvedValue('approve');

    await tool.execute('call-1', SIMPLE_REQUEST, undefined, undefined, ctx);

    expect(custom).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveBeenCalled();
    expect(operations.writeFile).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['deny', /denied/i],
    ['cancel', /denied/i],
    ['timeout', /didn't respond in time/i],
  ])('maps a %s decision to the agent message without editing', async (decision, message) => {
    const operations = buildFakeOperations('// old\n');
    const tool = createRequestCommentExceptionTool({ operations });
    const { ctx, custom } = buildTuiCtx();
    custom.mockResolvedValue(decision);

    const result = await tool.execute('call-1', SIMPLE_REQUEST, undefined, undefined, ctx);

    expect(textOf(result.content)).toMatch(message);
    expect(operations.writeFile).not.toHaveBeenCalled();
  });

  it('asks for feedback without a timeout once the human chose to request changes', async () => {
    const tool = createRequestCommentExceptionTool({
      operations: buildFakeOperations('// old\n'),
      timeoutSeconds: 30,
    });
    const { ctx, custom, input } = buildTuiCtx();
    custom.mockResolvedValue('requestChanges');
    input.mockResolvedValue('Trim it.');

    const result = await tool.execute('call-1', SIMPLE_REQUEST, undefined, undefined, ctx);

    expect(input).toHaveBeenCalledWith(expect.any(String));
    expect(input.mock.calls[0]).toHaveLength(1);
    expect(textOf(result.content)).toContain('Trim it.');
  });

  it('only starts the configured countdown once the dialog is focused', async () => {
    vi.useFakeTimers();
    const tool = createRequestCommentExceptionTool({
      operations: buildFakeOperations('// old\n'),
      timeoutSeconds: 30,
    });
    const { ctx, custom } = buildTuiCtx();
    let component: Awaited<ReturnType<DialogFactory>> | undefined;
    custom.mockImplementation(
      (factory: DialogFactory) =>
        new Promise((resolve) => {
          void Promise.resolve(
            factory(
              { requestRender: vi.fn(), terminal: { rows: 40 } } as never,
              { fg: (_color: string, text: string) => text, bold: (text: string) => text } as never,
              { matches: () => false } as never,
              resolve,
            ),
          ).then((created) => {
            component = created;
          });
        }),
    );
    let settled = false;

    const pending = tool
      .execute('call-1', SIMPLE_REQUEST, undefined, undefined, ctx)
      .then((value) => {
        settled = true;
        return value;
      });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(component).toBeDefined();
    expect(settled).toBe(false);

    Object.assign(component ?? {}, { focused: true });
    await vi.advanceTimersByTimeAsync(31_000);
    const result = await pending;
    vi.useRealTimers();

    expect(textOf(result.content)).toMatch(/didn't respond in time/i);
  });
});
