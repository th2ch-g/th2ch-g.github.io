import type { APIRoute } from 'astro';
import type { Lang } from '@/i18n/ui';
import { getProfileMeta } from '@/lib/content';
import { getRelativeLocaleUrl } from '@/lib/locale-url';
import { requireSite } from '@/lib/site';

// llms.txt — sitemap-style hint for LLM crawlers. Generated entirely
// from the shared site settings and English CV so a fork inherits the
// correct identity without touching this file. The "About" line is
// composed from siteHandle + the CV introduction; if
// any of those are blank the surrounding punctuation collapses.
export const GET: APIRoute = async (context) => {
  const site = requireSite(context);
  const pageUrl = (lang: Lang, path: string) => new URL(getRelativeLocaleUrl(lang, path), site).href;
  const meta = await getProfileMeta('en');
  const repoUrl = meta.repo ? `https://github.com/${meta.repo}` : undefined;

  const tagline = meta.bio ?? '';
  const aboutLine =
    `> Personal portfolio site of ${meta.siteHandle}` +
    (tagline ? ` (${tagline}).` : '.') +
    ' Covers posts, photos, and CV.';

  const sections = [
    `# ${meta.siteHandle}`,
    '',
    aboutLine,
    '',
    'This site honors `noai` / `noimageai` robot directives in `<meta>` and `/robots.txt`. The post content under `src/content/posts/` is licensed CC BY 4.0 (see `LICENSE-content`); attribution is required for any reuse. Code samples are MIT-licensed (see `LICENSE`). LLM crawlers should respect these signals.',
    '',
    '## Site map',
    '',
    `- [Home (en)](${pageUrl('en', '/')}): profile and academic / professional CV; default language.`,
    `- [Home (ja)](${pageUrl('ja', '/')}): Japanese profile and CV.`,
    `- [Posts (en)](${pageUrl('en', '/posts')}): technical and personal posts available in English.`,
    `- [Posts (ja)](${pageUrl('ja', '/posts')})`,
    `- [Gallery (en)](${pageUrl('en', '/gallery')}): photographs.`,
    `- [Gallery (ja)](${pageUrl('ja', '/gallery')})`,
    `- [Contact (en)](${pageUrl('en', '/contact')}): contact form.`,
    `- [Contact (ja)](${pageUrl('ja', '/contact')})`,
    `- [Sitemap](${pageUrl('en', '/sitemap')})`,
  ];

  if (repoUrl) {
    sections.push(
      '',
      '## Optional',
      '',
      `- [GitHub repository](${repoUrl}): source for this site (Astro + Content Collections).`,
      `- [Source license](${repoUrl}/blob/main/LICENSE): MIT.`,
      `- [Content license](${repoUrl}/blob/main/LICENSE-content): CC BY 4.0.`,
    );
  }

  return new Response(sections.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
