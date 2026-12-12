import { describe, expect, it } from 'vitest';
import { PUBLISHED_HOST, shouldCount } from '../src/analytics';

describe('shouldCount', () => {
  it('counts a production build on the published site', () => {
    expect(shouldCount(true, PUBLISHED_HOST)).toBe(true);
  });

  it("doesn't count development builds, localhost or a preview elsewhere", () => {
    expect(shouldCount(false, PUBLISHED_HOST)).toBe(false);
    expect(shouldCount(true, 'localhost')).toBe(false);
    expect(shouldCount(true, '127.0.0.1')).toBe(false);
    expect(shouldCount(false, 'localhost')).toBe(false);
  });
});
