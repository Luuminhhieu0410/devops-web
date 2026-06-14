// @ts-check
// See: https://docusaurus.io/docs/api/docusaurus-config

import {themes as prismThemes} from 'prism-react-renderer';

/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'Developer Knowledge Base',
  tagline: 'Improving daily work is even more important than doing daily work',
  favicon: 'img/favicon.ico',

  future: {
    v4: true,
  },

  url: 'https://your-docusaurus-site.example.com',
  baseUrl: '/',

  organizationName: 'kb',
  projectName: 'developer-knowledge-base',

  onBrokenLinks: 'throw',

  // Parse .md as plain CommonMark (not MDX), so raw `<1%`, `{...}` etc. from the
  // Notion export are treated literally instead of as JSX.
  markdown: {
    format: 'detect',
    hooks: {
      onBrokenMarkdownLinks: 'throw',
    },
  },

  i18n: {
    defaultLocale: 'vi',
    locales: ['vi'],
  },

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: './sidebars.js',
          routeBasePath: '/', // docs served at the site root
        },
        blog: false,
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
        respectPrefersColorScheme: true,
      },
      navbar: {
        title: 'Developer Knowledge Base',
        logo: {
          alt: 'Logo',
          src: 'img/logo.png',
        },
        items: [
          {
            type: 'docSidebar',
            sidebarId: 'tutorialSidebar',
            position: 'left',
            label: 'Tài liệu',
          },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {
            title: 'Tài liệu',
            items: [
              {
                label: 'Terraform',
                to: 'https://devopsvn.tech/terraform-series/terraform',
              },
              {
                label: 'AWS',
                to: 'https://devopsvn.tech/aws-practice',
              },
              {
                label: 'Kubernetes',
                to: 'https://devopsvn.tech/kubernetes',
              },
              {
                label: "GCP",
                to:"https://docs.cloud.google.com/run/docs/write-functions"
              }
            ],
          },
        ],
        copyright: `
    <div style="text-align:center">
      
      <div style="margin-top:12px;font-size:0.9rem;opacity:0.7">
        © ${new Date().getFullYear()} Developer Knowledge Base.
      </div>
    </div>
  `,
      },
      prism: {
        theme: prismThemes.github,
        darkTheme: prismThemes.dracula,
        additionalLanguages: ['bash', 'json', 'yaml', 'hcl', 'go', 'docker'],
      },
    }),
};

export default config;
