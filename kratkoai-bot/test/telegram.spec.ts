import { describe, it, expect } from 'vitest';
import { normalizeUpdate, formatRichMessage } from '../src/services/telegram';

describe('normalizeUpdate', () => {
  it('normalizes a standard message', () => {
    const result = normalizeUpdate({
      message: {
        chat: { id: 12345 },
        from: { first_name: 'Alice', username: 'alice' },
        text: 'hello',
      },
    });
    expect(result).toEqual({
      chatId: 12345,
      text: 'hello',
      from: { first_name: 'Alice', username: 'alice' },
      kind: 'message',
    });
  });

  it('normalizes edited_message', () => {
    const result = normalizeUpdate({
      edited_message: {
        chat: { id: 42 },
        from: { first_name: 'Bob' },
        text: 'edited text',
      },
    });
    expect(result).toMatchObject({ chatId: 42, text: 'edited text', kind: 'edited_message' });
  });

  it('normalizes channel_post', () => {
    const result = normalizeUpdate({
      channel_post: {
        chat: { id: 99 },
        text: 'channel msg',
      },
    });
    expect(result).toMatchObject({ chatId: 99, text: 'channel msg', kind: 'channel_post' });
  });

  it('skips callback_query', () => {
    const result = normalizeUpdate({
      callback_query: { message: { chat: { id: 1 } } },
    });
    expect(result).toHaveProperty('skip');
    expect((result as { skip: string }).skip).toContain('callback_query');
  });

  it('skips when no supported payload', () => {
    const result = normalizeUpdate({});
    expect(result).toHaveProperty('skip', 'no_supported_payload');
  });

  it('skips when no chat id', () => {
    const result = normalizeUpdate({
      message: { text: 'hi' },
    });
    expect(result).toHaveProperty('skip', 'no_chat_id');
  });

  it('skips when text and caption are empty', () => {
    const result = normalizeUpdate({
      message: {
        chat: { id: 1 },
        from: { first_name: 'Test' },
        text: '',
      },
    });
    expect(result).toHaveProperty('skip');
    expect((result as { skip: string }).skip).toContain('non_text');
  });

  it('falls back to caption when text is missing', () => {
    const result = normalizeUpdate({
      message: {
        chat: { id: 7 },
        from: { first_name: 'User' },
        caption: 'photo caption',
      },
    });
    expect(result).toMatchObject({ chatId: 7, text: 'photo caption', kind: 'message' });
  });

  it('skips when chat id is Infinity', () => {
    const result = normalizeUpdate({
      message: {
        chat: { id: Infinity },
        text: 'test',
      },
    });
    expect(result).toHaveProperty('skip', 'no_chat_id');
  });

  it('defaults from to empty object when missing', () => {
    const result = normalizeUpdate({
      message: {
        chat: { id: 1 },
        text: 'hi',
      },
    });
    expect(result).toMatchObject({ from: {} });
  });
});

describe('formatRichMessage', () => {
  it('formats bold with **', () => {
    expect(formatRichMessage('This is **bold** text')).toBe('This is <b>bold</b> text');
  });

  it('formats bold with __', () => {
    expect(formatRichMessage('This is __bold__ text')).toBe('This is <b>bold</b> text');
  });

  it('formats italic with *', () => {
    expect(formatRichMessage('This is *italic* text')).toBe('This is <i>italic</i> text');
  });

  it('formats italic with _', () => {
    expect(formatRichMessage('This is _italic_ text')).toBe('This is <i>italic</i> text');
  });

  it('formats inline code', () => {
    expect(formatRichMessage('Use `npm install`')).toBe('Use <code>npm install</code>');
  });

  it('formats unordered lists with -', () => {
    expect(formatRichMessage('- Item 1\n- Item 2')).toBe('• Item 1\n• Item 2');
  });

  it('formats unordered lists with *', () => {
    expect(formatRichMessage('* Item A\n* Item B')).toBe('• Item A\n• Item B');
  });

  it('handles combined formatting', () => {
    const input = '**Bold** and *italic* with `code`\n- list item';
    const expected = '<b>Bold</b> and <i>italic</i> with <code>code</code>\n• list item';
    expect(formatRichMessage(input)).toBe(expected);
  });

  it('returns plain text unchanged', () => {
    expect(formatRichMessage('no formatting here')).toBe('no formatting here');
  });

  it('handles empty string', () => {
    expect(formatRichMessage('')).toBe('');
  });
});
