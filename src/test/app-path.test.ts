import { describe, expect, it } from 'vitest';
import { isAppPath } from '@/App';

describe('isAppPath', () => {
  it('treats root variants as the app', () => {
    for (const p of ['/', '//', '///', '/index.html', '//index.html', '/index.html/']) expect(isAppPath(p)).toBe(true);
  });
  it('treats other paths as not found', () => {
    for (const p of ['/foo', '/growos', '/index.htm', '/api/x']) expect(isAppPath(p)).toBe(false);
  });
});
