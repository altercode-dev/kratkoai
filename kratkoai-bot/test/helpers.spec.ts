import { describe, it, expect } from 'vitest';
import { normalizeBaseUrl, parsePositiveInt, SLA_MAP } from '../src/utils/helpers';

describe('normalizeBaseUrl', () => {
	it('removes trailing slash', () => {
		expect(normalizeBaseUrl('https://example.com/')).toBe('https://example.com');
	});

	it('does not modify URL without trailing slash', () => {
		expect(normalizeBaseUrl('https://example.com')).toBe('https://example.com');
	});

	it('removes only one trailing slash', () => {
		expect(normalizeBaseUrl('https://example.com//')).toBe('https://example.com/');
	});

	it('handles empty string', () => {
		expect(normalizeBaseUrl('')).toBe('');
	});

	it('handles URL with path and trailing slash', () => {
		expect(normalizeBaseUrl('https://example.com/api/v1/')).toBe('https://example.com/api/v1');
	});

	it('handles single slash', () => {
		expect(normalizeBaseUrl('/')).toBe('');
	});
});

describe('parsePositiveInt', () => {
	it('parses valid number string', () => {
		expect(parsePositiveInt('42', 0)).toBe(42);
	});

	it('returns fallback for null', () => {
		expect(parsePositiveInt(null, 10)).toBe(10);
	});

	it('returns fallback for non-numeric string', () => {
		expect(parsePositiveInt('abc', 5)).toBe(5);
	});

	it('returns fallback for empty string', () => {
		expect(parsePositiveInt('', 7)).toBe(7);
	});

	it('parses zero as valid', () => {
		expect(parsePositiveInt('0', 10)).toBe(0);
	});

	it('parses large numbers', () => {
		expect(parsePositiveInt('999999', 0)).toBe(999999);
	});

	it('parses float as integer (truncates)', () => {
		expect(parsePositiveInt('3.14', 0)).toBe(3);
	});

	it('returns fallback for negative numbers', () => {
		expect(parsePositiveInt('-5', 10)).toBe(10);
	});

	it('returns fallback for Infinity', () => {
		expect(parsePositiveInt('Infinity', 0)).toBe(0);
	});
});

describe('SLA_MAP', () => {
	it('has correct P1 value', () => {
		expect(SLA_MAP.P1).toBe(30);
	});

	it('has correct P2 value', () => {
		expect(SLA_MAP.P2).toBe(120);
	});

	it('has correct P3 value', () => {
		expect(SLA_MAP.P3).toBe(480);
	});

	it('has exactly 3 entries', () => {
		expect(Object.keys(SLA_MAP)).toHaveLength(3);
	});
});
