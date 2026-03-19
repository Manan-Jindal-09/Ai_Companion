import { getErrorMessage, truncate, capitalize } from './helpers';

describe('helpers', () => {
  test('getErrorMessage formats network failures for local development', () => {
    expect(getErrorMessage({ message: 'Network Error' })).toBe(
      'Backend unavailable. Make sure the server is running on http://localhost:5000.'
    );
  });

  test('getErrorMessage prefers API error payloads', () => {
    expect(getErrorMessage({
      response: { data: { error: 'Readable API failure' } },
      message: 'Low-level error',
    })).toBe('Readable API failure');
  });

  test('truncate shortens long strings safely', () => {
    expect(truncate('abcdef', 4)).toBe('abcd…');
  });

  test('capitalize uppercases the first character only', () => {
    expect(capitalize('neutral')).toBe('Neutral');
  });
});
