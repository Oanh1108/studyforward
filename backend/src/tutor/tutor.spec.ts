import { META_MARK, ReplySplitter, recentFileIds, titleFrom, toContents } from './tutor.rules.js';
import type { TutorMessage } from './tutor.entity.js';

describe('ReplySplitter', () => {
  it('never lets the mark or the JSON through, however the stream is cut', () => {
    const whole = `Hello there.\n${META_MARK}\n{"replyVi":"Xin chào.","correction":"Hi","tip":"x"}`;
    for (const size of [1, 3, 7, whole.length]) {
      const splitter = new ReplySplitter();
      let shown = '';
      for (let i = 0; i < whole.length; i += size) shown += splitter.push(whole.slice(i, i + size));
      expect(shown.trim()).toBe('Hello there.');
      expect(splitter.result()).toEqual({ reply: 'Hello there.', textVi: 'Xin chào.', correction: 'Hi', tip: 'x' });
    }
  });

  it('keeps a "<" that turns out not to be the mark, and survives broken JSON', () => {
    const splitter = new ReplySplitter();
    expect(splitter.push('a <<') + splitter.push(' b')).toBe('a << b');
    const broken = new ReplySplitter();
    broken.push(`Ok ${META_MARK}{"replyVi":`);
    expect(broken.result()).toEqual({ reply: 'Ok', textVi: '', correction: '', tip: '' });
  });
});

describe('the translation', () => {
  it('is kept for an English answer and dropped for one already in Vietnamese', () => {
    const read = (reply: string) => {
      const splitter = new ReplySplitter();
      splitter.push(`${reply} ${META_MARK}{"replyVi":"Bản dịch"}`);
      return splitter.result().textVi;
    };
    expect(read('Nice to meet you. How was your day?')).toBe('Bản dịch');
    expect(read('Bức ảnh này rất dễ thương. This is a duck. Bạn thấy sao?')).toBe('');
  });
});

describe('the grammar pattern', () => {
  const read = (meta: object) => {
    const splitter = new ReplySplitter();
    splitter.push(`Ok ${META_MARK}${JSON.stringify(meta)}`);
    return splitter.result();
  };

  it('comes with a correction, with at most three example sentences', () => {
    const structure = { pattern: 'would like to + verb', meaning: 'Muốn làm gì', examples: ['a', 'b', 7, 'c', 'd'] };
    expect(read({ correction: 'I would like to go.', structure }).structure).toEqual({ ...structure, examples: ['a', 'b', 'c'] });
  });

  it('is left out without a correction or a pattern', () => {
    expect(read({ correction: '', structure: { pattern: 'x', examples: [] } }).structure).toBeUndefined();
    expect(read({ correction: 'Hi', structure: { pattern: '', examples: ['a'] } }).structure).toBeUndefined();
    expect(read({ correction: 'Hi', structure: 'nonsense' }).structure).toBeUndefined();
  });
});

describe('what the model is sent', () => {
  const file = (id: string) => ({ id, name: id + '.png', mimeType: 'image/png' });

  it('starts with the learner and includes only the newest files', () => {
    const messages: TutorMessage[] = [
      { role: 'model', text: 'greeting' },
      ...['a', 'b', 'c', 'd', 'e'].map((id): TutorMessage => ({ role: 'user', text: id, attachments: [file(id)] })),
    ];
    expect(recentFileIds(messages)).toEqual(['b', 'c', 'd', 'e']);
    const files = new Map(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { mimeType: 'image/png', data: id }]));
    const contents = toContents(messages, files);
    expect(contents[0].role).toBe('user');
    expect(contents[0].parts[0]).toEqual({ text: '[Tệp đã gửi trước đó: a.png]' });
    expect(contents[4].parts[0]).toEqual({ inline_data: { mime_type: 'image/png', data: 'e' } });
  });

  it('names a chat after its first words or its file', () => {
    expect(titleFrom('  Phân biệt\naffect  ')).toBe('Phân biệt affect');
    expect(titleFrom('', 'de-thi.pdf')).toBe('de-thi.pdf');
    expect(titleFrom('x'.repeat(100))).toHaveLength(60);
  });
});
