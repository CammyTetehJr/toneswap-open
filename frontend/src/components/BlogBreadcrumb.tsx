import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { SITE_URL } from '../lib/site'

interface Props {
  /** Label for the current page (last crumb). */
  current: string
}

export default function BlogBreadcrumb({ current }: Props) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: SITE_URL,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Blog',
        item: `${SITE_URL}/blog`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: current,
      },
    ],
  }

  return (
    <>
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(schema)}</script>
      </Helmet>
      <nav aria-label="Breadcrumb" className="max-w-[680px] mx-auto px-6 sm:px-8 pt-6 pb-0">
        <ol className="flex items-center gap-1.5 font-sans text-caption text-muted/50">
          <li><Link to="/" className="hover:text-muted transition-colors">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link to="/blog" className="hover:text-muted transition-colors">Blog</Link></li>
          <li aria-hidden="true">/</li>
          <li className="text-muted/80 truncate max-w-[200px] sm:max-w-none">{current}</li>
        </ol>
      </nav>
    </>
  )
}
