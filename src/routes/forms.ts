import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import type { Form, FormField } from '@devvit/shared-types/shared/form.js';
import { reddit } from '@devvit/web/server';
import { prioritizeModqueue } from '../core/prioritizer';

type PrioritizeFormValues = {
  limit?: number;
  maxResults?: number;
  minScore?: number;
  includePosts?: boolean;
  includeComments?: boolean;
};

type ResultsFormValues = {
  selectedItem?: string[];
};

export const forms = new Hono();

const DEFAULT_RUN_OPTIONS = {
  limit: 50,
  maxResults: 10,
  minScore: 3,
  includePosts: true,
  includeComments: true,
};

forms.post('/prioritize-modqueue-submit', async (c) => {
  const values = await c.req.json<PrioritizeFormValues>();
  const options = normalizeRunOptions(values);

  if (!options.includePosts && !options.includeComments) {
    return c.json<UiResponse>(
      {
        showToast: 'Select posts, comments, or both to scan.',
      },
      200
    );
  }

  const user = await reddit.getCurrentUser();
  if (!user) {
    return c.json<UiResponse>(
      {
        showToast: 'Unable to verify your moderator status.',
      },
      200
    );
  }

  const subreddit = await reddit.getCurrentSubreddit();
  const modPermissions = await user.getModPermissionsForSubreddit(
    subreddit.name
  );
  const canModerate =
    modPermissions.includes('all') || modPermissions.includes('posts');

  if (!canModerate) {
    return c.json<UiResponse>(
      {
        showToast: 'You need post moderation permissions to use this tool.',
      },
      200
    );
  }

  try {
    const results = await prioritizeModqueue(subreddit, options);
    if (results.length === 0) {
      return c.json<UiResponse>(
        {
          showToast: 'No modqueue items met the minimum score.',
        },
        200
      );
    }

    const summary = formatSummary(results);
    const optionsField: FormField = {
      type: 'select',
      name: 'selectedItem',
      label: 'Open an item',
      options: results.map((item) => ({
        label: `[${item.score}] ${item.type}: ${item.title}`,
        value: item.url,
      })),
      required: true,
      multiSelect: false,
    };

    const summaryField: FormField = {
      type: 'paragraph',
      name: 'summary',
      label: 'Summary',
      defaultValue: summary,
      disabled: true,
    };

    const form: Form = {
      title: 'Modqueue priority results',
      description: 'Sorted by highest risk score.',
      acceptLabel: 'Open selected',
      cancelLabel: 'Close',
      fields: [summaryField, optionsField],
    };

    return c.json<UiResponse>(
      {
        showForm: {
          name: 'priorityResults',
          form,
        },
      },
      200
    );
  } catch (err) {
    console.error('Failed to prioritize modqueue', err);
    return c.json<UiResponse>(
      {
        showToast: 'Prioritization failed. Please try again later.',
      },
      200
    );
  }
});

forms.post('/priority-results-submit', async (c) => {
  const values = await c.req.json<ResultsFormValues>();
  const selected = values.selectedItem?.[0];

  if (!selected) {
    return c.json<UiResponse>(
      {
        showToast: 'Select an item to open.',
      },
      200
    );
  }

  return c.json<UiResponse>(
    {
      navigateTo: selected,
    },
    200
  );
});

function normalizeRunOptions(values: PrioritizeFormValues) {
  const limit = clampNumber(values.limit, 1, 100, DEFAULT_RUN_OPTIONS.limit);
  const maxResults = clampNumber(
    values.maxResults,
    1,
    25,
    DEFAULT_RUN_OPTIONS.maxResults
  );
  const minScore = clampNumber(
    values.minScore,
    0,
    999,
    DEFAULT_RUN_OPTIONS.minScore
  );

  return {
    limit,
    maxResults: Math.min(maxResults, limit),
    minScore,
    includePosts: Boolean(
      values.includePosts ?? DEFAULT_RUN_OPTIONS.includePosts
    ),
    includeComments: Boolean(
      values.includeComments ?? DEFAULT_RUN_OPTIONS.includeComments
    ),
  };
}

function clampNumber(
  value: number | undefined,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, value));
}

function formatSummary(
  results: {
    score: number;
    type: string;
    title: string;
    reasons: string[];
    url: string;
  }[]
) {
  return results
    .map((item, index) => {
      const reasons = item.reasons.slice(0, 3).join('; ');
      return `${index + 1}. [${item.score}] ${item.type}: ${item.title}\n${reasons}\n${item.url}`;
    })
    .join('\n\n');
}
