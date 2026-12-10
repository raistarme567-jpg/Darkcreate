export interface TermsItem {
  label: string;
  detail: string;
}

export interface TermsSection {
  title: string;
  intro?: string;
  body?: string;
  items?: TermsItem[];
}

export const DARK_CREATE_TERMS_META = {
  title: 'Terms and Conditions — Dark Create',
  effectiveDate: 'December 2026',
  platform: 'Dark Create (2D/3D Game, Quiz & App Development Studio)',
  welcome:
    'Welcome to Dark Create. By creating an account, accessing the studio, writing scripts, importing assets, generating API keys, or publishing/downloading games and apps on Dark Create, you agree to comply with and be bound by these Terms and Conditions. Please read them carefully.',
};

export const DARK_CREATE_TERMS_SECTIONS: TermsSection[] = [
  {
    title: '1. Eligibility & Account Responsibility',
    items: [
      {
        label: 'Account Security',
        detail:
          'You are responsible for maintaining the confidentiality of your account credentials, API keys, and connected external provider settings. Any activity performed through your account is your responsibility.',
      },
      {
        label: 'Accurate Information',
        detail:
          'You agree to provide accurate profile details and complete any required account or safety verification steps truthfully when prompted.',
      },
      {
        label: 'No Account Sharing or Impersonation',
        detail:
          'Do not impersonate another creator, brand, or administrator, and do not sell, rent, or transfer your account access without authorization.',
      },
    ],
  },
  {
    title: '2. What You CAN Do (Permitted Uses)',
    intro: 'As a creator or player on Dark Create, you are encouraged to:',
    items: [
      {
        label: 'Create Original Projects',
        detail:
          'Build 2D games, 3D games, quiz games, and custom apps using Dark Create visual tools and FireScript.',
      },
      {
        label: 'Import Authorized Assets',
        detail:
          'Upload and use 3D models, textures, images, sprites, and audio files that you created yourself or have legal permission/license to use.',
      },
      {
        label: 'Control Your Visibility',
        detail:
          'Keep your projects private while developing, or publish your completed games/apps to the public Store with your custom logo, name, and screenshots.',
      },
      {
        label: 'Use Built-in Studio Tools',
        detail:
          'Use the Visual-to-Code helper, FLAI coding assistance, Console debugger, Ads configuration, Screen Recording, and export/build tools for legitimate development and content creation.',
      },
      {
        label: 'Engage Respectfully',
        detail:
          'Play published games, view public creator profiles, and leave constructive, respectful comments on published apps.',
      },
    ],
  },
  {
    title: '3. What You MUST NOT Do (Prohibited Activities)',
    intro: 'To protect creators, players, and the Dark Create platform, you strictly agree NOT to:',
    items: [
      {
        label: 'No Unauthorized Content or Piracy',
        detail:
          "Do not upload, import, or distribute copyrighted 3D models, audio, images, trademarks, or cloned games/apps unless you own the rights or have explicit permission from the owner.",
      },
      {
        label: 'No Harmful, Illegal, or Abusive Content',
        detail:
          'Do not create or publish content containing malware, viruses, phishing links, hate speech, harassment, explicit/adult material, extreme violence, scams, or anything illegal under applicable law.',
      },
      {
        label: 'No Reverse Engineering or Source Extraction',
        detail:
          "Do not attempt to bypass security walls, extract private source code/FireScript from other creators' projects, scrape internal endpoints, or tamper with platform security checks.",
      },
      {
        label: 'No Automated Abuse or Spam',
        detail:
          "Do not use bots, automated scripts, or excessive requests to overload FLAI, inflate views/downloads, spam comments, or disrupt other users' sessions.",
      },
      {
        label: 'No Deceptive Ads or Fake Links',
        detail:
          'Do not insert malicious redirects, deceptive popups, or unauthorized third-party tracking inside published apps or live stream metadata.',
      },
    ],
  },
  {
    title: '4. Authorized Content & Intellectual Property',
    items: [
      {
        label: 'Your Creations',
        detail:
          'You retain ownership of the original games, apps, FireScript logic, and original assets that you create on Dark Create.',
      },
      {
        label: 'License to Host & Display',
        detail:
          'When you publish a game or app publicly on Dark Create, you grant Dark Create a non-exclusive, worldwide license to host, display, package, and make that published build available to users on the platform according to your visibility settings.',
      },
      {
        label: 'Takedown & Removal',
        detail:
          'Dark Create reserves the right to unpublish, quarantine, or remove any project, asset, or comment that violates intellectual property rights or these Terms.',
      },
    ],
  },
  {
    title: '5. Privacy, Project Visibility & Public Comments',
    items: [
      {
        label: 'Private vs. Public Control',
        detail:
          'Unpublished projects and accounts set to Private in Settings → Accessibility remain hidden from public discovery. Once you publish an app or set your profile to Public, your public profile, published app details, download/view counts, and user comments become visible to others.',
      },
      {
        label: 'Comment Rules',
        detail:
          'Comments on published apps must remain respectful and relevant. Spam, abusive language, or links to harmful external websites are prohibited and may be removed.',
      },
    ],
  },
  {
    title: '6. FLAI, External AI Providers & API Keys',
    items: [
      {
        label: 'FLAI Assistance & Security Separation',
        detail:
          'Dark Create uses FLAI to assist with code suggestions, development guidance, and studio workflows, kept separate from the dedicated Security Guard integrity layer. Always review and test generated scripts before publishing.',
      },
      {
        label: 'Generated API Keys & Scoped URLs',
        detail:
          'Any API keys or scoped sharing URLs generated inside Dark Create provide strictly limited access to allowed public capabilities/info and must only be used within permitted limits. Do not share secret keys publicly or attempt to access unauthorized data through them.',
      },
      {
        label: 'User AI Provider',
        detail:
          "If you connect an external AI service (such as Gemini or another third-party AI agent) inside your profile settings, it operates strictly within your own profile and projects, and you are responsible for complying with that provider's terms, usage quotas, and billing/privacy rules.",
      },
    ],
  },
  {
    title: '7. Monetization (Ads), Live Streaming & Builds',
    items: [
      {
        label: 'Ads & AdMob Compliance',
        detail:
          "If you add Banner, Popup, Reward, or custom ads to your app, you must follow all rules of your ad network (such as Google AdMob) and must never encourage invalid clicks or fraudulent impressions.",
      },
      {
        label: 'Screen Recording & Live Streaming',
        detail:
          "When using screen recording, mic, facecam, or live streaming features (such as YouTube, Facebook, or Instagram integrations), you are responsible for your broadcast content, privacy permissions, and compliance with the connected platform's policies.",
      },
      {
        label: 'Builds & Device Performance',
        detail:
          'Desktop packages (.exe, .msi, .dmg, .AppImage, .deb), mobile builds (.apk, .aab, iOS Lite), and performance/thermal safety guards are provided to assist deployment and stability; final device performance and store approval depend on your project optimization, build environment, and hardware limits.',
      },
    ],
  },
  {
    title: '8. Security Enforcement, Suspension & Updates',
    items: [
      {
        label: 'Active Security Monitoring',
        detail:
          'Dark Create uses automated in-app security and integrity checks to detect unknown/untrusted resources, policy violations, and unauthorized access attempts.',
      },
      {
        label: 'Enforcement Actions',
        detail:
          'Violation of these Terms may result in blocked resources, temporary restrictions, unpublishing of apps, revocation of API keys, or permanent account suspension.',
      },
      {
        label: 'Changes to Terms',
        detail:
          'Dark Create may update these Terms and Conditions as new features are introduced. Continued use of Dark Create after updates are posted constitutes acceptance of the updated Terms.',
      },
    ],
  },
  {
    title: '9. Contact & Support',
    body: 'If you encounter a technical issue, need to report unauthorized content, or require assistance, please reach out through the in-app Settings → Help channel.',
  },
];
