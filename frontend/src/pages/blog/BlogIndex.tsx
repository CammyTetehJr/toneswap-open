import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import Footer from '../../components/Footer'
import { SITE_URL } from '../../lib/site'

const POSTS: {
  href: string
  tag: string
  title: string
  description: string
  readTime: string
  featured?: boolean
}[] = [
  {
    href: '/blog/ai-writing-patterns',
    tag: 'AI writing',
    title: '7 AI writing patterns your readers can spot',
    description: 'The tells that make your reader think "this sounds like ChatGPT" and how to fix each one.',
    readTime: '5 min read',
    featured: true,
  },
  {
    href: '/blog/change-tone-guide',
    tag: 'Writing guide',
    title: 'How to change the tone of your writing',
    description: 'The 4 dimensions of writing tone with before-and-after examples for each.',
    readTime: '5 min read',
  },
  {
    href: '/blog/email-rewrite-checklist',
    tag: 'Email writing',
    title: 'The professional email rewrite checklist',
    description: '5 steps that turn any draft into a clear, professional message that gets a response.',
    readTime: '5 min read',
  },
  {
    href: '/blog/soften-blunt-message',
    tag: 'Communication',
    title: 'How to soften a blunt message without losing your point',
    description: '6 workplace scenarios where a small tone shift makes the difference between feedback that lands and feedback that burns.',
    readTime: '4 min read',
  },
  {
    href: '/blog/confident-emails',
    tag: 'Email writing',
    title: 'Email phrases that sound confident, not demanding',
    description: '8 weak phrases to replace with confident alternatives that get results.',
    readTime: '4 min read',
  },
]

export default function BlogIndex() {
  const featured = POSTS.find(p => p.featured)
  const rest = POSTS.filter(p => !p.featured)

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>Blog: Writing Guides and Tone Tips | ToneSwap</title>
        <meta name="description" content="Practical guides on writing tone, email rewrites, confident communication, creative writing, and fixing AI writing patterns." />
        <link rel="canonical" href={`${SITE_URL}/blog`} />
      </Helmet>

      {/* Header */}
      <section className="pt-28 sm:pt-36 pb-10 px-6 sm:px-8">
        <div className="max-w-5xl mx-auto">
          <p className="font-sans text-caption text-muted mb-3">Blog</p>
          <h1 className="text-heading sm:text-display font-semibold text-txt mb-5">
            Guides, updates, and writing tips
          </h1>
          <p className="font-sans text-caption text-muted max-w-lg leading-[1.8]">
            Practical advice on tone, email writing, creative writing, and making AI text sound like you.
          </p>
        </div>
      </section>

      {/* Rule */}
      <div className="max-w-5xl mx-auto px-6 sm:px-8"><div className="h-px bg-bdr" /></div>

      {/* Featured post */}
      {featured && (
        <section className="px-6 sm:px-8">
          <div
            className="max-w-5xl mx-auto"
          >
            <Link to={featured.href} className="block py-10 group">
              <div className="flex items-center gap-2 font-sans text-caption mb-4">
                <span className="text-txt">{featured.tag}</span>
                <span className="text-muted">/</span>
                <span className="text-muted">{featured.readTime}</span>
              </div>
              <h2 className="font-semibold text-xl sm:text-heading text-txt mb-3 leading-snug group-hover:text-txt transition-colors duration-150">
                {featured.title}
              </h2>
              <p className="font-sans text-small text-muted leading-[1.7] mb-5 max-w-2xl">
                {featured.description}
              </p>
              <span className="font-sans text-caption text-txt group-hover:underline transition-colors duration-150">
                Read post
              </span>
            </Link>
          </div>
        </section>
      )}

      {/* Rule */}
      <div className="max-w-5xl mx-auto px-6 sm:px-8"><div className="h-px bg-bdr" /></div>

      {/* Post list */}
      <section className="px-6 sm:px-8 pb-16">
        <div className="max-w-5xl mx-auto">
          {rest.map((post, i) => (
            <div
              key={post.href}
            >
              <Link to={post.href} className="block py-6 border-b border-bdr group">
                <div className="flex items-center gap-2 font-sans text-caption mb-2">
                  <span className="text-txt">{post.tag}</span>
                  <span className="text-muted">/</span>
                  <span className="text-muted">{post.readTime}</span>
                </div>
                <div className="flex items-start justify-between gap-8">
                  <div className="flex-1 min-w-0">
                    <h2 className="font-semibold text-base sm:text-lg text-txt leading-snug mb-1.5 group-hover:text-txt transition-colors duration-150">
                      {post.title}
                    </h2>
                    <p className="font-sans text-small text-muted leading-[1.7] line-clamp-2">{post.description}</p>
                  </div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  )
}
