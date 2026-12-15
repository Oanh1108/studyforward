import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseFeed, paragraphsOf } from './news.feed.js';
import { NewsService } from './news.service.js';

const body = `<p class='originally-published'><small>Originally published on <a href='x'>Global Voices</a></small></p>
<div class="wp-caption"><img src="a.jpg"/><p class="wp-caption-text">A caption.</p></div>
<p>First <em>one</em> &amp; only.</p><script>alert(1)</script><h2>A heading</h2><p>It&#8217;s here&nbsp;now.</p>
<div class='gv-rss-footer'><p>Written by somebody</p></div>`;

const item = (link: string, content = body) => `<item><title>Seeds &#038; farms</title><link>${link}</link>
<dc:creator><![CDATA[An Author]]></dc:creator><pubDate>Mon, 14 Dec 2026 06:00:48 +0000</pubDate>
<category><![CDATA[Bolivia]]></category><category><![CDATA[Feature]]></category>
<description><![CDATA[In short.]]></description><content:encoded><![CDATA[${content}]]></content:encoded></item>`;

const feed = `<rss><channel>${item('https://globalvoices.org/a/')}${item('https://elsewhere.test/b/')}${item('https://globalvoices.org/c/', '<p>Too short.</p>')}</channel></rss>`;

describe('the news feed', () => {
  it('keeps the words of an article and drops captions, scripts and credits', () => {
    expect(paragraphsOf(body)).toEqual(['First one & only.', 'A heading', 'It’s here now.']);
  });

  it('takes only readable articles from the source', () => {
    expect(parseFeed(feed)).toEqual([
      {
        id: 'https://globalvoices.org/a/',
        url: 'https://globalvoices.org/a/',
        title: 'Seeds & farms',
        author: 'An Author',
        date: '2026-12-14T06:00:48.000Z',
        topics: ['Bolivia'],
        summary: 'In short.',
        paragraphs: ['First one & only.', 'A heading', 'It’s here now.'],
      },
    ]);
  });
});

describe('the news service', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks the source once while fresh and keeps the last answer when it fails', async () => {
    const source = vi.fn().mockResolvedValueOnce(new Response(feed)).mockRejectedValue(new Error('down'));
    vi.stubGlobal('fetch', source);
    const service = new NewsService();
    const [a, b] = await Promise.all([service.articles(0), service.articles(0)]);
    expect(a).toHaveLength(1);
    expect(b).toEqual(a);
    expect(await service.articles(60_000)).toEqual(a);
    expect(source).toHaveBeenCalledTimes(1);
    expect(await service.articles(31 * 60_000)).toEqual(a);
    expect(source).toHaveBeenCalledTimes(2);
  });

  it('says so when there is nothing to give', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 500 })));
    await expect(new NewsService().articles(0)).rejects.toThrow('Chưa lấy được báo');
  });
});
