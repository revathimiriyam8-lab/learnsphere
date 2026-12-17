import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isSafeUrl, sanitizeHtml, stripHtml } from '../sanitize';

describe('learnsphere sanitize utilities', () => {
  it('validates safe URLs and rejects javascript/data URLs', () => {
    assert.equal(isSafeUrl('https://example.com/resource'), true);
    assert.equal(isSafeUrl('/courses/intro'), true);
    assert.equal(isSafeUrl('javascript:alert(1)'), false);
  });

  it('sanitizes unsafe HTML and strips tags', () => {
    const cleaned = sanitizeHtml('<p>Hello</p><script>alert(1)</script>');
    assert.ok(!cleaned.includes('<script>'));
    assert.ok(cleaned.includes('Hello'));
    assert.equal(stripHtml('<p>Hello <b>world</b></p>').trim(), 'Hello world');
  });
});
