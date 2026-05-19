import { describe, expect, it } from 'vitest';
import { prioritizeModqueue } from '../core/prioritizer';
import { forms } from '../routes/forms';
import { menu } from '../routes/menu';

describe('modqueue prioritizer smoke test', () => {
  it('exports core modules', () => {
    expect(typeof prioritizeModqueue).toBe('function');
    expect(menu).toBeDefined();
    expect(forms).toBeDefined();
  });
});
