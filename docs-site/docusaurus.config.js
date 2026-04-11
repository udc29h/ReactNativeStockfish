// @ts-check
import { themes as prismThemes } from 'prism-react-renderer';

const isVercel = process.env.VERCEL === '1';

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'React Native Stockfish',
  tagline: 'Use Stockfish chess engine in your React Native application',
  favicon: 'img/favicon.ico',

  future: {
    v4: true,
  },

  url: isVercel
    ? 'https://react-native-stockfish.vercel.app'
    : 'https://loloof64.github.io',
  baseUrl: isVercel ? '/' : '/ReactNativeStockfish/',

  organizationName: 'loloof64',
  projectName: 'ReactNativeStockfish',

  onBrokenLinks: 'throw',

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  // Enable Mermaid diagram support
  markdown: {
    mermaid: true,
  },
  themes: ['@docusaurus/theme-mermaid'],

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: './sidebars.js',
          editUrl:
            'https://github.com/loloof64/ReactNativeStockfish/tree/develop/docs-site/',
        },
        blog: false, // Disable blog
        theme: {
          customCss: './src/css/custom.css',
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      colorMode: {
        defaultMode: 'dark',
        respectPrefersColorScheme: true,
      },
      navbar: {
        title: 'React Native Stockfish',
        logo: {
          alt: 'React Native Stockfish Logo',
          src: 'img/logo.svg',
        },
        items: [
          {
            type: 'docSidebar',
            sidebarId: 'tutorialSidebar',
            position: 'left',
            label: 'Documentation',
          },
          {
            href: 'https://www.npmjs.com/package/@loloof64/react-native-stockfish',
            label: 'npm',
            position: 'right',
          },
          {
            href: 'https://github.com/loloof64/ReactNativeStockfish',
            label: 'GitHub',
            position: 'right',
          },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {
            title: 'Documentation',
            items: [
              {
                label: 'Getting Started',
                to: '/docs/',
              },
              {
                label: 'API Reference',
                to: '/docs/api-reference',
              },
              {
                label: 'UCI Protocol',
                to: '/docs/uci-protocol',
              },
            ],
          },
          {
            title: 'Resources',
            items: [
              {
                label: 'GitHub',
                href: 'https://github.com/loloof64/ReactNativeStockfish',
              },
              {
                label: 'npm',
                href: 'https://www.npmjs.com/package/@loloof64/react-native-stockfish',
              },
              {
                label: 'Stockfish',
                href: 'https://stockfishchess.org/',
              },
            ],
          },
          {
            title: 'Credits',
            items: [
              {
                label: 'Stockfish 17',
                href: 'https://stockfishchess.org/',
              },
              {
                label: 'Built with Docusaurus',
                href: 'https://docusaurus.io/',
              },
            ],
          },
        ],
        copyright: `Copyright © ${new Date().getFullYear()} Laurent Bernabé. MIT License. Built with Docusaurus.`,
      },
      prism: {
        theme: prismThemes.github,
        darkTheme: prismThemes.dracula,
        additionalLanguages: ['bash', 'kotlin', 'cpp', 'cmake', 'ruby', 'java'],
      },
      mermaid: {
        theme: { light: 'neutral', dark: 'dark' },
      },
    }),
};

export default config;
