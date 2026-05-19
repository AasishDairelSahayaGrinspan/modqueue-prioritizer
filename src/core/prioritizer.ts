import { settings } from '@devvit/web/server';
import type { Comment, Post, Subreddit } from '@devvit/web/server';

export type PrioritizeRunOptions = {
  limit: number;
  includePosts: boolean;
  includeComments: boolean;
  minScore: number;
  maxResults: number;
};

export type PrioritizedItem = {
  id: string;
  type: 'post' | 'comment';
  title: string;
  permalink: string;
  url: string;
  score: number;
  reasons: string[];
};

type PrioritySettings = {
  reportWeight: number;
  newAccountDays: number;
  newAccountWeight: number;
  lowKarmaThreshold: number;
  lowKarmaWeight: number;
  suspiciousDomains: string[];
  domainWeight: number;
  crowdControlWeight: number;
  spamWeight: number;
};

type RawSettings = Partial<Omit<PrioritySettings, 'suspiciousDomains'>> & {
  suspiciousDomains?: string;
};

const DEFAULT_SETTINGS: PrioritySettings = {
  reportWeight: 3,
  newAccountDays: 7,
  newAccountWeight: 4,
  lowKarmaThreshold: 50,
  lowKarmaWeight: 3,
  suspiciousDomains: [],
  domainWeight: 3,
  crowdControlWeight: 2,
  spamWeight: 5,
};

const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24;

export async function prioritizeModqueue(
  subreddit: Subreddit,
  options: PrioritizeRunOptions
): Promise<PrioritizedItem[]> {
  const config = normalizeSettings(await settings.getAll<RawSettings>());
  const listing = await subreddit.getModQueue({
    type: 'all',
    limit: options.limit,
  });
  const items = await listing.all();

  const filtered = items.filter((item) =>
    isComment(item) ? options.includeComments : options.includePosts
  );

  const scored = await Promise.all(
    filtered.map((item) => scoreItem(item, config))
  );

  return scored
    .filter((item) => item.score >= options.minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, options.maxResults);
}

async function scoreItem(
  item: Post | Comment,
  config: PrioritySettings
): Promise<PrioritizedItem> {
  const reasons: string[] = [];
  let score = 0;

  const reports = isComment(item) ? item.numReports : item.numberOfReports;
  if (reports > 0) {
    const reportScore = reports * config.reportWeight;
    score += reportScore;
    reasons.push(`${reports} report(s) (+${reportScore})`);
  }

  if (item.spam) {
    score += config.spamWeight;
    reasons.push(`Marked as spam (+${config.spamWeight})`);
  }

  if (isComment(item) && item.collapsedBecauseCrowdControl) {
    score += config.crowdControlWeight;
    reasons.push(`Crowd control collapsed (+${config.crowdControlWeight})`);
  }

  const author = await item.getAuthor();
  if (author) {
    const ageDays = Math.floor(
      (Date.now() - author.createdAt.getTime()) / MILLISECONDS_PER_DAY
    );
    if (ageDays <= config.newAccountDays) {
      score += config.newAccountWeight;
      reasons.push(`New account (${ageDays}d, +${config.newAccountWeight})`);
    }

    const karma = author.linkKarma + author.commentKarma;
    if (karma <= config.lowKarmaThreshold) {
      score += config.lowKarmaWeight;
      reasons.push(`Low karma (${karma}, +${config.lowKarmaWeight})`);
    }
  } else {
    reasons.push('Author unavailable');
  }

  if (!isComment(item)) {
    const domain = getDomain(item.url);
    if (domain && domainMatches(domain, config.suspiciousDomains)) {
      score += config.domainWeight;
      reasons.push(`Domain match (${domain}, +${config.domainWeight})`);
    }
  }

  if (reasons.length === 0) {
    reasons.push('No risk signals');
  }

  const title = isComment(item)
    ? truncate(item.body, 80)
    : truncate(item.title, 120);

  return {
    id: item.id,
    type: isComment(item) ? 'comment' : 'post',
    title,
    permalink: item.permalink,
    url: toFullUrl(item.permalink),
    score,
    reasons,
  };
}

function normalizeSettings(raw: RawSettings): PrioritySettings {
  return {
    reportWeight: raw.reportWeight ?? DEFAULT_SETTINGS.reportWeight,
    newAccountDays: raw.newAccountDays ?? DEFAULT_SETTINGS.newAccountDays,
    newAccountWeight: raw.newAccountWeight ?? DEFAULT_SETTINGS.newAccountWeight,
    lowKarmaThreshold:
      raw.lowKarmaThreshold ?? DEFAULT_SETTINGS.lowKarmaThreshold,
    lowKarmaWeight: raw.lowKarmaWeight ?? DEFAULT_SETTINGS.lowKarmaWeight,
    suspiciousDomains: parseDomainList(raw.suspiciousDomains),
    domainWeight: raw.domainWeight ?? DEFAULT_SETTINGS.domainWeight,
    crowdControlWeight:
      raw.crowdControlWeight ?? DEFAULT_SETTINGS.crowdControlWeight,
    spamWeight: raw.spamWeight ?? DEFAULT_SETTINGS.spamWeight,
  };
}

function parseDomainList(input?: string): string[] {
  if (!input) {
    return [];
  }

  return input
    .split(/[\s,]+/)
    .map((entry) => normalizeDomain(entry))
    .filter((entry) => entry.length > 0);
}

function normalizeDomain(entry: string): string {
  return entry
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');
}

function getDomain(url: string): string | undefined {
  if (!url) {
    return undefined;
  }

  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch (err) {
    console.warn('Unable to parse URL domain', url, err);
    return undefined;
  }
}

function domainMatches(domain: string, list: string[]): boolean {
  return list.some(
    (entry) => domain === entry || domain.endsWith(`.${entry}`)
  );
}

function toFullUrl(permalink: string): string {
  if (permalink.startsWith('http')) {
    return permalink;
  }

  return `https://www.reddit.com${permalink}`;
}

function truncate(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return `${trimmed.slice(0, Math.max(0, maxLength - 1))}…`;
}

function isComment(item: Post | Comment): item is Comment {
  return 'postId' in item;
}
