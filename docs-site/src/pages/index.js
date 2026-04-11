import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';

import styles from './index.module.css';

function HomepageHeader() {
  const { siteConfig } = useDocusaurusContext();
  return (
    <header className={clsx('hero hero--primary', styles.heroBanner)}>
      <div className="container">
        <Heading as="h1" className="hero__title">
          ♟ {siteConfig.title}
        </Heading>
        <p className="hero__subtitle">{siteConfig.tagline}</p>
        <div className={styles.buttons}>
          <Link className="button button--secondary button--lg" to="/docs/">
            Get Started →
          </Link>
          <Link
            className="button button--outline button--lg"
            style={{
              marginLeft: '1rem',
              color: 'white',
              borderColor: 'rgba(255,255,255,0.4)',
            }}
            to="/docs/api-reference"
          >
            API Reference
          </Link>
        </div>
      </div>
    </header>
  );
}

function Feature({ emoji, title, description }) {
  return (
    <div className={clsx('col col--4')}>
      <div
        className="text--center"
        style={{ fontSize: '3rem', marginBottom: '0.5rem' }}
      >
        {emoji}
      </div>
      <div className="text--center padding-horiz--md">
        <Heading as="h3">{title}</Heading>
        <p>{description}</p>
      </div>
    </div>
  );
}

const FeatureList = [
  {
    emoji: '🚀',
    title: 'Stockfish 17 Engine',
    description:
      'Full-strength Stockfish 17 with NNUE evaluation, running natively on iOS and Android. No server required.',
  },
  {
    emoji: '⚡',
    title: 'Simple React Hook',
    description:
      'Just one hook — useStockfish — gives you everything: start, stop, send commands, and receive output.',
  },
  {
    emoji: '🔧',
    title: 'UCI Protocol',
    description:
      'Communicate with the engine using the standard Universal Chess Interface. Analyze positions, find best moves, and more.',
  },
];

export default function Home() {
  const { siteConfig } = useDocusaurusContext();
  return (
    <Layout
      title={siteConfig.title}
      description="Use Stockfish chess engine in your React Native application"
    >
      <HomepageHeader />
      <main>
        <section className={styles.features}>
          <div className="container">
            <div className="row">
              {FeatureList.map((props, idx) => (
                <Feature key={idx} {...props} />
              ))}
            </div>
          </div>
        </section>

        {/* Quick install section */}
        <section style={{ padding: '2rem 0', textAlign: 'center' }}>
          <div className="container">
            <Heading as="h2">Quick Install</Heading>
            <pre
              style={{
                display: 'inline-block',
                padding: '1rem 2rem',
                borderRadius: '8px',
                fontSize: '1.1rem',
                marginTop: '1rem',
              }}
            >
              npm install @udaychauhan/react-native-stockfish
            </pre>
          </div>
        </section>
      </main>
    </Layout>
  );
}
