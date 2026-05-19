import { Hono } from 'hono';
import type { MenuItemRequest, UiResponse } from '@devvit/web/shared';
import type { FormField } from '@devvit/shared-types/shared/form.js';

export const menu = new Hono();

const DEFAULT_RUN_OPTIONS = {
  limit: 50,
  maxResults: 10,
  minScore: 3,
  includePosts: true,
  includeComments: true,
};

const buildPrioritizeFields = (): FormField[] => [
  {
    name: 'limit',
    label: 'Items to scan',
    type: 'number',
    defaultValue: DEFAULT_RUN_OPTIONS.limit,
    helpText: 'Max 100 items per run.',
    required: true,
  },
  {
    name: 'maxResults',
    label: 'Results to show',
    type: 'number',
    defaultValue: DEFAULT_RUN_OPTIONS.maxResults,
    required: true,
  },
  {
    name: 'minScore',
    label: 'Minimum score',
    type: 'number',
    defaultValue: DEFAULT_RUN_OPTIONS.minScore,
    helpText: 'Filter out low-risk items.',
    required: true,
  },
  {
    name: 'includePosts',
    label: 'Include posts',
    type: 'boolean',
    defaultValue: DEFAULT_RUN_OPTIONS.includePosts,
  },
  {
    name: 'includeComments',
    label: 'Include comments',
    type: 'boolean',
    defaultValue: DEFAULT_RUN_OPTIONS.includeComments,
  },
];

const buildPrioritizeForm = () => ({
  fields: buildPrioritizeFields(),
  title: 'Prioritize modqueue',
  description:
    'Scores items using your app settings (reports, account age, karma, and domains).',
  acceptLabel: 'Generate',
  cancelLabel: 'Cancel',
});

menu.post('/prioritize-modqueue', async (c) => {
  await c.req.json<MenuItemRequest>();
  return c.json<UiResponse>(
    {
      showForm: {
        name: 'prioritizeModqueue',
        form: buildPrioritizeForm(),
      },
    },
    200
  );
});
