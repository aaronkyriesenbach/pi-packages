import type {
  AgentToolResult,
  AgentToolUpdateCallback,
  ExtensionContext,
  ToolDefinition,
} from '@earendil-works/pi-coding-agent';
import {
  createEditToolDefinition,
  type EditOperations,
  type EditToolDetails,
} from '@earendil-works/pi-coding-agent';
import { Type, type Static } from 'typebox';

import {
  CommentExceptionDialog,
  COMMENT_EXCEPTION_OPTIONS,
  REQUEST_COMMENT_EXCEPTION_CHOICES,
  type CommentExceptionDecision,
} from './comment-exception-dialog.js';

export { REQUEST_COMMENT_EXCEPTION_CHOICES };

// Live-only bypass-request tool; see ADR 0003 — never persisted, registered
// only by session_start (index.ts) when allowAgentBypassRequest + hasUI hold.

const requestCommentExceptionEditSchema = Type.Object({
  oldText: Type.String({
    description:
      'Exact text for one targeted replacement. It must be unique in the original file and must not overlap with any other edits[].oldText in the same call.',
  }),
  newText: Type.String({ description: 'Replacement text for this targeted edit.' }),
});

export const requestCommentExceptionSchema = Type.Object({
  path: Type.String({ description: 'Path to the file to edit (relative or absolute)' }),
  edits: Type.Array(requestCommentExceptionEditSchema, {
    description:
      'One or more targeted replacements, mirroring the edit tool. Each oldText must match a unique region of the current file.',
  }),
  reason: Type.String({
    description:
      'Why this comment should be allowed to exceed the gate threshold and land anyway. Must not be empty.',
  }),
});

export type RequestCommentExceptionInput = Static<typeof requestCommentExceptionSchema>;

const CHOICES = COMMENT_EXCEPTION_OPTIONS.map((option) => option.label);

function formatEditForReview(
  edit: RequestCommentExceptionInput['edits'][number],
  index: number,
): string {
  return [
    `Edit ${(index + 1).toFixed(0)}:`,
    '  Current text:',
    edit.oldText,
    '  Requested text:',
    edit.newText,
  ].join('\n');
}

function buildPromptTitle(input: RequestCommentExceptionInput): string {
  const edits = input.edits.map(formatEditForReview).join('\n\n');
  return [
    `The agent wants to keep a comment in ${input.path} that gate mode would otherwise strip.`,
    '',
    edits,
    '',
    `Reason given: ${input.reason}`,
  ].join('\n');
}

async function promptForDecision(
  ctx: ExtensionContext,
  params: RequestCommentExceptionInput,
  timeoutSeconds: number | undefined,
): Promise<CommentExceptionDecision> {
  if (ctx.mode === 'tui') {
    return ctx.ui.custom<CommentExceptionDecision>(
      (tui, theme, keybindings, done) =>
        new CommentExceptionDialog({
          request: params,
          timeoutSeconds,
          tui,
          theme,
          keybindings,
          done,
        }),
    );
  }

  const timeoutMs = timeoutSeconds ? timeoutSeconds * 1000 : undefined;
  const startedAt = Date.now();
  const choice = await ctx.ui.select(
    buildPromptTitle(params),
    CHOICES,
    timeoutMs === undefined ? undefined : { timeout: timeoutMs },
  );
  const selected = COMMENT_EXCEPTION_OPTIONS.find((option) => option.label === choice);
  if (selected) return selected.decision;
  const timedOut = timeoutMs !== undefined && Date.now() - startedAt >= timeoutMs;
  return timedOut ? 'timeout' : 'cancel';
}

export interface RequestCommentExceptionToolOptions {
  operations?: EditOperations;
  timeoutSeconds?: number;
}

export function createRequestCommentExceptionTool(
  options: RequestCommentExceptionToolOptions = {},
): ToolDefinition<typeof requestCommentExceptionSchema, EditToolDetails | undefined> {
  return {
    name: 'request_comment_exception',
    label: 'Request comment exception',
    description:
      "Ask a human to let a comment gate mode would otherwise strip land anyway. Presents the comment's current/requested text and your reason as an approve/deny/request-changes choice. Approved edits are applied exactly like the edit tool, including its oldText staleness check. Nothing about the request is persisted — every call is resolved live, in the moment.",
    promptSnippet: 'Ask a human to approve a comment that exceeds the gate-mode threshold',
    promptGuidelines: [
      'Give a specific, concrete reason — vague justifications are easy to deny.',
      'If denied or asked for changes, shorten the comment or revise it instead of repeating the same request.',
    ],
    parameters: requestCommentExceptionSchema,
    executionMode: 'sequential',

    async execute(
      toolCallId: string,
      params: RequestCommentExceptionInput,
      signal: AbortSignal | undefined,
      onUpdate: AgentToolUpdateCallback<EditToolDetails | undefined> | undefined,
      ctx: ExtensionContext,
    ): Promise<AgentToolResult<EditToolDetails | undefined>> {
      if (params.reason.trim() === '') {
        throw new Error('request_comment_exception requires a non-empty reason.');
      }

      const decision = await promptForDecision(ctx, params, options.timeoutSeconds);

      if (decision === 'timeout') {
        return {
          content: [
            {
              type: 'text',
              text: "The human didn't respond in time. Proceed without the comment (shorten it to fit the gate-mode threshold or drop it). You may flag it to the human at the end.",
            },
          ],
          details: undefined,
        };
      }

      if (decision === 'approve') {
        const editToolDefinition = createEditToolDefinition(
          ctx.cwd,
          options.operations ? { operations: options.operations } : undefined,
        );
        return editToolDefinition.execute(
          toolCallId,
          { path: params.path, edits: params.edits },
          signal,
          onUpdate,
          ctx,
        );
      }

      if (decision === 'requestChanges') {
        const feedback = await ctx.ui.input('What should change before this comment can land?');
        const trimmedFeedback = feedback?.trim();
        return {
          content: [
            {
              type: 'text',
              text: trimmedFeedback
                ? `The human requested changes instead of approving this comment: ${trimmedFeedback}`
                : 'The human requested changes but did not provide feedback text. Revise the comment (or shorten it) and try again.',
            },
          ],
          details: undefined,
        };
      }

      return {
        content: [
          {
            type: 'text',
            text: 'The human denied this request. Shorten the comment to fit the gate-mode threshold instead.',
          },
        ],
        details: undefined,
      };
    },
  };
}
