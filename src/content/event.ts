import { withBase } from '../config/paths';

export const FEED_SRC = withBase('/video/fnaf.mp4');
export const FEED_POSTER = withBase('/img/fnaf-poster.webp');

export interface NavItem {
  readonly id: string;
  readonly label: string;
}

export interface NavCta {
  readonly label: string;
  readonly href: string;
}

export interface AboutStatItem {
  readonly to: number;
  readonly prefix: string;
  readonly suffix: string;
  readonly label: string;
}

export interface AboutMiniCard {
  readonly title: string;
  readonly body: string;
}

export interface AboutData {
  readonly eyebrow: string;
  readonly title: string;
  readonly lead: string;
  readonly cards: {
    readonly trick: AboutMiniCard;
    readonly treat: AboutMiniCard;
  };
  readonly stats: readonly AboutStatItem[];
  readonly chips: readonly string[];
  readonly cta: {
    readonly label: string;
    readonly href: string;
  };
  readonly fallbackCardTitle: string;
}

export type DateMilestoneId =
  | 'opens'
  | 'session'
  | 'credits'
  | 'deadline'
  | 'judging'
  | 'winners';

export interface DateMilestone {
  readonly id: DateMilestoneId;
  readonly iso: string;
  readonly endIso?: string;
  readonly pt: string;
  readonly title: string;
  readonly text: string;
  readonly highlight?: boolean;
}

export interface CategoryItem {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
}

export interface PrizeItem {
  readonly title: string;
  readonly award: string;
  readonly note?: string;
}

export interface RegistrationData {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly videoCaption: string;
  readonly submitLabel: string;
  readonly submittingLabel: string;
  readonly progressLabel: string;
  readonly teamSizes: readonly number[];
  readonly maxTeamSize: number;
  readonly tracks: readonly CategoryItem[];
  readonly devpostUrl: string;
  readonly fields: {
    readonly name: {
      readonly label: string;
      readonly placeholder: string;
      readonly autoComplete: string;
      readonly idleHelper: string;
      readonly thinkingHelper: string;
      readonly happyHelper: string;
      readonly angryEmpty: string;
      readonly angryInvalid: string;
    };
    readonly email: {
      readonly label: string;
      readonly placeholder: string;
      readonly autoComplete: string;
      readonly idleHelper: string;
      readonly thinkingHelper: string;
      readonly happyHelper: string;
      readonly angryEmpty: string;
      readonly angryInvalid: string;
    };
    readonly teamName: {
      readonly label: string;
      readonly placeholder: string;
      readonly autoComplete: string;
      readonly idleHelper: string;
      readonly thinkingHelper: string;
      readonly happyHelper: string;
      readonly angryEmpty: string;
      readonly angryInvalid: string;
    };
    readonly teamSize: {
      readonly label: string;
      readonly idleHelper: string;
      readonly happyHelper: string;
      readonly angryEmpty: string;
    };
    readonly track: {
      readonly label: string;
      readonly idleHelper: string;
      readonly happyHelper: string;
      readonly angryEmpty: string;
    };
  };
  readonly success: {
    readonly titlePrefix: string;
    readonly devpostLabel: string;
    readonly devpostNote: string;
    readonly editLabel: string;
  };
}

export interface RuleCard {
  readonly id: 'build' | 'ship' | 'show';
  readonly numeral: 'I' | 'II' | 'III';
  readonly title: 'BUILD' | 'SHIP' | 'SHOW';
  readonly counter: '1 / 3' | '2 / 3' | '3 / 3';
  readonly icon: 'hammer' | 'anchor' | 'eye';
  readonly items: readonly string[];
}

export interface RulesData {
  readonly title: string;
  readonly sub: string;
  readonly notePrefix: string;
  readonly noteLinkLabel: string;
  readonly noteHref: string;
  readonly cards: readonly RuleCard[];
}

export interface EventData {
  readonly meta: {
    readonly name: string;
    readonly organizer: string;
    readonly prizePool: string;
    readonly teamMax: number;
    readonly tagline: string;
  };
  readonly links: {
    readonly hackathon: string;
    readonly dates: string;
    readonly rules: string;
    readonly resources: string;
    readonly discord: string;
    readonly contactEmail: string;
    readonly hashtag: string;
  };
  readonly eyebrow: string;
  readonly title: string;
  readonly tagline: string;
  readonly chips: readonly string[];
  readonly cta: {
    readonly label: string;
    readonly href: string;
  };
  readonly navLogo: string;
  readonly nav: readonly NavItem[];
  readonly navCta: NavCta;
  readonly about: AboutData;
  readonly datesSection: {
    readonly eyebrow: string;
    readonly title: string;
    readonly openDevpostLabel: string;
    readonly finalDeadlineRibbon: string;
  };
  readonly dates: readonly DateMilestone[];
  readonly categories: readonly CategoryItem[];
  readonly prizes: readonly PrizeItem[];
  readonly registration: RegistrationData;
  readonly rules: RulesData;
  readonly footer: FooterData;
  readonly notFound: NotFoundData;
}

export interface FooterSkinMeta {
  readonly id: 'pac-orange' | 'pac-bone' | 'pac-witch' | 'pac-pumpkin';
  readonly label: string;
}

export interface FooterData {
  readonly arcade: {
    readonly marquee: string;
    readonly armHint: string;
    readonly attractPrompt: string;
    readonly readyText: string;
    readonly pausedText: string;
    readonly gameOverText: string;
    readonly winText: string;
    readonly controlsHint: string;
    readonly skins: readonly FooterSkinMeta[];
  };
  readonly monitor: {
    readonly headerId: string;
    readonly statusText: string;
    readonly recText: string;
    readonly topCaption: string;
    readonly bottomCaption: string;
    readonly noSignalText: string;
    readonly unmuteLabel: string;
    readonly muteLabel: string;
    readonly glitchLabel: string;
    readonly feedAriaLabel: string;
    readonly cameras: readonly {
      readonly id: 'cam01' | 'cam02' | 'cam04';
      readonly label: string;
      readonly badge?: string;
    }[];
  };
  readonly info: {
    readonly lead: string;
    readonly rulesNote: string;
    readonly notFoundBtnLabel: string;
    readonly notFoundAriaLabel: string;
    readonly creditsLine: string;
    readonly copyright: string;
  };
}

export interface NotFoundData {
  readonly code: string;
  readonly routeAriaLabel: string;
  readonly heading: string;
  readonly body: string;
  readonly ctaLabel: string;
  readonly skullAriaLabel: string;
  readonly skullLines: readonly string[];
  readonly skullAngryLine: string;
  readonly handAriaLabel: string;
  readonly handLines: readonly string[];
  readonly handJumpLine: string;
  readonly handFiveCatchesLine: string;
}

const META = {
  name: 'Kiroween 2026',
  organizer: 'Kiro (AWS), managed by Devpost',
  prizePool: '$100,000',
  teamMax: 3,
  tagline: 'Build something wicked and git commit to the darkness.',
} as const;

export const EVENT: EventData = {
  meta: META,
  links: {
    hackathon: 'https://kiroween.devpost.com/',
    dates: 'https://kiroween.devpost.com/details/dates',
    rules: 'https://kiroween.devpost.com/rules',
    resources: 'https://kiroween.devpost.com/resources',
    discord: 'https://discord.gg/kirodotdev',
    contactEmail: 'sara@devpost.com',
    hashtag: '#KiroweenHackathon26',
  },
  eyebrow: 'Kiro × Devpost · Online hackathon',
  title: 'KIROWEEN',
  tagline: META.tagline,
  chips: ['Oct 30 – Dec 4, 2026', '$100,000 in prizes', 'Online · Teams up to 3'],
  cta: {
    label: 'Join the Haunt',
    href: '#register',
  },
  navLogo: 'Kiroween',
  nav: [
    { id: 'hero', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'dates', label: 'Dates' },
    { id: 'register', label: 'Register' },
    { id: 'rules', label: 'Rules' },
  ],
  navCta: {
    label: 'Register',
    href: '#register',
  },
  about: {
    eyebrow: 'About the hackathon',
    title: 'Where code meets the crypt',
    lead: 'Kiroween is Kiro’s annual Halloween-themed online hackathon, hosted on Devpost and sponsored by Amazon Web Services. Build a working application with Kiro, AWS’s agentic AI development tool, and compete across four spooky categories.',
    cards: {
      trick: {
        title: 'The Trick',
        body: 'Pick a category (Resurrection, Frankenstein, Skeleton Crew or Costume Contest) and build something brand new between Oct 30 and Dec 4.',
      },
      treat: {
        title: 'The Treat',
        body: '$100,000 in prizes, from $30,000 for first place to Kiro credits and subscriptions, plus bonus prizes along the way.',
      },
    },
    stats: [
      { to: 100, prefix: '$', suffix: 'K', label: 'Prize pool' },
      { to: 4, prefix: '', suffix: '', label: 'Categories' },
      { to: 35, prefix: '', suffix: '', label: 'Days to build' },
      { to: 3, prefix: '', suffix: '', label: 'Max team size' },
    ],
    chips: ['Beginner-friendly', 'Teams up to 3', 'Fully online'],
    cta: {
      label: 'Claim your spot',
      href: '#register',
    },
    fallbackCardTitle: 'TRICK OR TREAT',
  },
  datesSection: {
    eyebrow: 'The ritual schedule',
    title: 'Mark your dates',
    openDevpostLabel: 'Open Devpost',
    finalDeadlineRibbon: 'Final deadline',
  },
  dates: [
    {
      id: 'opens',
      iso: '2026-10-30T16:00:00Z',
      pt: 'Oct 30, 2026 · 9:00 AM PDT',
      title: 'Submissions open',
      text: 'Start building. Only new projects made during the submission period qualify.',
    },
    {
      id: 'session',
      iso: '2026-11-11T18:00:00Z',
      pt: 'Nov 11, 2026 · 10:00 AM PT',
      title: 'Devpost build session',
      text: 'Join the live Devpost build session.',
    },
    {
      id: 'credits',
      iso: '2026-12-01T20:00:00Z',
      pt: 'Dec 1, 2026 · 12:00 PM PT',
      title: 'Free credits request closes',
      text: 'Last day to request 4,000 free Kiro credits for the submission period.',
    },
    {
      id: 'deadline',
      iso: '2026-12-04T22:00:00Z',
      pt: 'Dec 4, 2026 · 2:00 PM PST',
      title: 'Submission deadline',
      text: 'Repo, demo video, live app and Kiro write-up are due. No edits after the period closes.',
      highlight: true,
    },
    {
      id: 'judging',
      iso: '2026-12-16T21:00:00Z',
      endIso: '2027-01-29T21:00:00Z',
      pt: 'Dec 16, 2026 – Jan 29, 2027 · 1:00 PM PST',
      title: 'Judging period',
      text: 'Scored on impact, technological implementation, design, innovation and presentation.',
    },
    {
      id: 'winners',
      iso: '2027-02-03T17:00:00Z',
      pt: 'Feb 3, 2027 · 9:00 AM PST',
      title: 'Winners announced',
      text: 'Winners are announced across all categories and bonus prizes.',
    },
  ],
  categories: [
    {
      id: 'resurrection',
      name: 'Resurrection',
      summary: 'Bring a discontinued or obsolete technology back to life with a modern reimagining.',
    },
    {
      id: 'frankenstein',
      name: 'Frankenstein',
      summary: 'Combine seemingly incompatible technologies into one unexpectedly powerful app.',
    },
    {
      id: 'skeleton-crew',
      name: 'Skeleton Crew',
      summary: 'A lean, flexible code template shown through two distinct applications.',
    },
    {
      id: 'costume-contest',
      name: 'Costume Contest',
      summary: 'Any app with a haunting, polished, unforgettable interface and spooky design elements.',
    },
  ],
  prizes: [
    { title: '1st Place', award: '$30,000' },
    { title: '2nd Place', award: '$20,000' },
    { title: '3rd Place', award: '$10,000' },
    { title: 'Best Startup Project', award: '$10,000' },
    { title: 'Best Resurrection', award: '$5,000' },
    { title: 'Best Frankenstein', award: '$5,000' },
    { title: 'Best Skeleton Crew', award: '$5,000' },
    { title: 'Best Costume Contest', award: '$5,000' },
    { title: 'Best Ghost of Kiroween Past', award: '$2,000' },
    { title: 'Best Student Project', award: '$1,500 + 1-year Kiro Pro Max', note: '1 per category' },
    { title: 'Best Kiro Crew App', award: '$1,000' },
    { title: 'Best Demo', award: '$1,000' },
    { title: 'Bonus Blog Prize', award: '2,000 Kiro credits', note: '100 winners' },
    { title: 'Social Blitz Prize', award: '3-month Kiro Pro+', note: '5 winners' },
  ],
  registration: {
    eyebrow: 'Enter the crypt',
    title: 'Claim Your Coffin',
    subtitle: 'Kiroween 2026 · Teams of up to 3',
    videoCaption: 'Light the lantern. Join the haunt.',
    submitLabel: 'Summon My Team',
    submittingLabel: 'Summoning coven...',
    progressLabel: 'Ritual readiness',
    teamSizes: [1, 2, 3],
    maxTeamSize: META.teamMax,
    tracks: [
      {
        id: 'resurrection',
        name: 'Resurrection',
        summary: 'Bring a discontinued or obsolete technology back to life with a modern reimagining.',
      },
      {
        id: 'frankenstein',
        name: 'Frankenstein',
        summary: 'Combine seemingly incompatible technologies into one unexpectedly powerful app.',
      },
      {
        id: 'skeleton-crew',
        name: 'Skeleton Crew',
        summary: 'A lean, flexible code template shown through two distinct applications.',
      },
      {
        id: 'costume-contest',
        name: 'Costume Contest',
        summary: 'Any app with a haunting, polished, unforgettable interface and spooky design elements.',
      },
    ],
    devpostUrl: 'https://kiroween.devpost.com/',
    fields: {
      name: {
        label: 'Name',
        placeholder: 'Elena Rook',
        autoComplete: 'name',
        idleHelper: 'Enter your name (3+ letters)',
        thinkingHelper: 'Keep summoning those letters...',
        happyHelper: 'Looks spooky good',
        angryEmpty: "Don't leave me in the dark...",
        angryInvalid: 'At least 3 letters needed',
      },
      email: {
        label: 'Email Address',
        placeholder: 'elena@coven.dev',
        autoComplete: 'email',
        idleHelper: 'For your summon scroll',
        thinkingHelper: 'Finish your full domain (name@domain.com)...',
        happyHelper: 'Looks spooky good',
        angryEmpty: "Don't leave me in the dark...",
        angryInvalid: 'Need a valid domain & TLD (e.g. name@gmail.com)',
      },
      teamName: {
        label: 'Team Name',
        placeholder: 'Midnight Assemblers',
        autoComplete: 'organization',
        idleHelper: 'Coven or solo codename (2+ chars)',
        thinkingHelper: 'One more character to raise the team...',
        happyHelper: 'Coven name bound',
        angryEmpty: "Don't leave me in the dark...",
        angryInvalid: 'At least 2 characters needed',
      },
      teamSize: {
        label: 'Team Size',
        idleHelper: 'Choose 1 to 3 builders',
        happyHelper: 'Coven size locked',
        angryEmpty: "Don't leave me in the dark...",
      },
      track: {
        label: 'Preferred Haunted Track',
        idleHelper: 'Pick one haunted track',
        happyHelper: 'Track sealed in blood',
        angryEmpty: "Don't leave me in the dark...",
      },
    },
    success: {
      titlePrefix: "You're in the crypt,",
      devpostLabel: 'Complete registration on Devpost',
      devpostNote: 'Official submission happens on Devpost.',
      editLabel: 'Edit details',
    },
  },
  rules: {
    title: 'The Rules of the Crypt',
    sub: 'Three cards. Break none.',
    notePrefix: 'Verify final rules on ',
    noteLinkLabel: 'kiroween.devpost.com',
    noteHref: 'https://kiroween.devpost.com/rules',
    cards: [
      {
        id: 'build',
        numeral: 'I',
        title: 'BUILD',
        counter: '1 / 3',
        icon: 'hammer',
        items: [
          'Original project, solely owned by your team',
          'Built NEW between Oct 30 and Dec 4, 2026',
          'Teams of up to 3 people',
          'Fully online and beginner-friendly',
        ],
      },
      {
        id: 'ship',
        numeral: 'II',
        title: 'SHIP',
        counter: '2 / 3',
        icon: 'anchor',
        items: [
          'Public GitHub repo with source, assets and setup instructions',
          'Open-source license in the repo',
          '/.kiro folder at the repo root (specs, hooks, steering), not git-ignored',
          'Working app URL',
        ],
      },
      {
        id: 'show',
        numeral: 'III',
        title: 'SHOW',
        counter: '3 / 3',
        icon: 'eye',
        items: [
          'Public YouTube demo video under 3 minutes',
          'Show the app running; no third-party trademarks or copyrighted material',
          'Write-up of how you used Kiro',
          'Written feature description, in English',
        ],
      },
    ],
  },
  footer: {
    arcade: {
      marquee: 'KIRO-MAN',
      armHint: 'Click or press Enter to play',
      attractPrompt: 'PRESS START',
      readyText: 'READY!',
      pausedText: 'PAUSED',
      gameOverText: 'PRESS START TO RETRY',
      winText: 'YOU SURVIVED THE NIGHT',
      controlsHint: 'Arrows / WASD · Enter / Space · Esc exits',
      skins: [
        { id: 'pac-orange', label: 'Ember' },
        { id: 'pac-bone', label: 'Skull' },
        { id: 'pac-witch', label: 'Hex' },
        { id: 'pac-pumpkin', label: 'Jack' },
      ],
    },
    monitor: {
      headerId: 'SEC-TERM 09',
      statusText: 'WATCHING',
      recText: 'REC',
      topCaption: 'SAFE_ZONE_MONITOR // DO NOT LOOK AWAY',
      bottomCaption: 'DO NOT LOOK AWAY',
      noSignalText: 'NO SIGNAL',
      unmuteLabel: 'Unmute Feed',
      muteLabel: 'Mute Feed',
      glitchLabel: 'Glitch',
      feedAriaLabel: 'Looping security camera feed',
      cameras: [
        { id: 'cam01', label: 'CAM 01' },
        { id: 'cam02', label: 'CAM 02' },
        { id: 'cam04', label: 'CAM 04', badge: 'LIVE' },
      ],
    },
    info: {
      lead: 'A Kiro hackathon by AWS, managed on Devpost. Fully online. Builds due Dec 4, 2026.',
      rulesNote: 'Verify final rules on Devpost.',
      notFoundBtnLabel: '404',
      notFoundAriaLabel: 'Open the 404 crypt',
      creditsLine:
        'Built for Kiroween 2026. Art, video and sprites are AI-generated or supplied by the team; see CREDITS.md.',
      copyright: '© 2026 Kiroween project',
    },
  },
  notFound: {
    code: '404',
    routeAriaLabel: 'Error 404',
    heading: "You've wandered into the wrong crypt.",
    body: 'This page was buried a long time ago.',
    ctaLabel: 'Back home',
    skullAriaLabel: 'Poke the skull',
    skullLines: [
      'Wrong click, mortal.',
      'Do not poke the dead.',
      'Still wrong, mortal.',
      'Persistent. I like that.',
      'There is nothing here. Go home.',
    ],
    skullAngryLine: 'ENOUGH.',
    handAriaLabel: 'Catch the creeping hand',
    handLines: [
      'Hey! Hands off!',
      "Got me. Nobody said I'd be fast.",
      'Rude.',
      'Let go, I have a crypt to run.',
      'You were supposed to chase me!',
    ],
    handJumpLine: 'Not today!',
    handFiveCatchesLine: 'Fine. You win. Now go home.',
  },
};
