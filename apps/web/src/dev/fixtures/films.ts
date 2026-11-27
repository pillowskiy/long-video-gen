import type { Description, PartStatus, ProfileCard, Segment } from '#shared/api/contract.ts';

import { foxExtendOutput, foxPlateOutput, marketOutput } from './evidence.ts';
import type { Fact, FixtureFilm } from './stand-in.ts';

// One sample film in every state a person meets, from the writer drafting to the finished film.

const part = (
  id: string,
  action: string,
  camera: string,
  sound: string,
  shows: string[],
  seconds: number,
  lines: Segment['lines'] = [],
): Segment => ({ id, action, camera, sound, lines, shows, seconds });

const foxBible: Description['bible'] = {
  look: {
    style: 'Hand-painted watercolour, soft edges, visible paper grain',
    mood: 'Hushed and cold, the first light slowly warming',
    camera: 'Slow and steady at eye level, one continuous take',
  },
  references: [
    {
      id: 'mira',
      name: 'Mira',
      description:
        'A slight young red fox with a white-tipped tail and amber eyes, frost on her whiskers.',
    },
    {
      id: 'river',
      name: 'The river',
      description: 'A wide river under clear blue-grey ice, snow drifted along both banks.',
    },
    {
      id: 'pines',
      name: 'The pines',
      description: 'Tall dark pines on the far bank, their tops lit pink by the dawn.',
    },
  ],
};

const fox: Description = {
  idea: { text: 'A red fox crosses a frozen river at dawn', seconds: 50, aspect: '16:9' },
  bible: foxBible,
  storyboard: {
    opening: {
      id: 'k0',
      description:
        'Mira at the near bank among dry reeds, looking out at the ice; the far pines in blue shadow.',
      shows: ['mira', 'river', 'pines'],
    },
    segments: [
      part(
        's1',
        'Mira steps from the reeds onto the ice, testing it with one paw, then the other.',
        'slow push in from behind',
        'wind over the ice, reeds rustling',
        ['mira', 'river'],
        10,
      ),
      part(
        's2',
        'She trots out across the ice, faster as it holds, tail level.',
        'tracking alongside at her height',
        'soft paw steps on ice',
        ['mira', 'river'],
        10,
      ),
      part(
        's3',
        'She slows and stops as a crack sounds and spreads ahead of her.',
        'slow push in to her face',
        'a sharp crack, then silence',
        ['mira', 'river'],
        10,
      ),
      part(
        's4',
        'She backs up two steps, gathers herself, and leaps the crack.',
        'low angle, holding as she rises',
        'ice groaning, a quick breath',
        ['mira', 'river', 'pines'],
        10,
      ),
      part(
        's5',
        'She lands, runs the last stretch and climbs the bank into the pines.',
        'follows, then settles as she turns',
        'snow crunching, birds waking',
        ['mira', 'pines'],
        10,
      ),
    ],
  },
  takes: {},
};

const foxStudy: Description = {
  idea: { text: 'A red fox crosses a frozen river at dawn', seconds: 9, aspect: '16:9' },
  bible: foxBible,
  storyboard: {
    opening: fox.storyboard.opening,
    segments: [
      part(
        's1',
        'Mira steps from the reeds onto the ice.',
        'fixed, wide',
        'wind over the ice',
        ['mira', 'river'],
        3,
      ),
      part(
        's2',
        'She trots out toward the middle of the river.',
        'fixed, wide',
        'paw steps on ice',
        ['mira', 'river'],
        3,
      ),
      part(
        's3',
        'She stops and looks across at the pines.',
        'fixed, wide',
        'wind, a distant bird',
        ['mira', 'river', 'pines'],
        3,
      ),
    ],
  },
  takes: {},
};

const boat: Description = {
  idea: {
    text: 'A paper boat sails a rain-filled gutter down to the harbour',
    seconds: 45,
    aspect: '9:16',
  },
  bible: {
    look: {
      style: 'Rain-soaked city at street level, shallow depth of field',
      mood: 'Small and brave, grey turning to silver',
      camera: 'Low, close to the water, drifting with the boat',
    },
    references: [
      {
        id: 'boat',
        name: 'The boat',
        description: 'A boat folded from a page of sheet music, its edges softening in the rain.',
      },
      {
        id: 'gutter',
        name: 'The gutter',
        description: 'A cobbled street gutter running fast with rainwater and fallen leaves.',
      },
      {
        id: 'harbour',
        name: 'The harbour',
        description: 'Grey water between moored fishing boats, gulls on the posts.',
      },
    ],
  },
  storyboard: {
    opening: {
      id: 'k0',
      description: 'The boat set down in the gutter by a child’s hand, rain dimpling the water.',
      shows: ['boat', 'gutter'],
    },
    segments: [
      part(
        's1',
        'The current takes the boat and it races away down the gutter.',
        'low, chasing just behind',
        'rain, running water',
        ['boat', 'gutter'],
        11,
      ),
      part(
        's2',
        'It escapes a drain grate, rights itself and runs on toward the culvert.',
        'overhead, then dropping low',
        'water gurgling through the grate',
        ['boat', 'gutter'],
        11,
      ),
      part(
        's3',
        'It rides the dark pipe and shoots out into the harbour.',
        'with the boat, into the light',
        'an echoing rush, then open air',
        ['boat', 'harbour'],
        11,
      ),
      part(
        's4',
        'It drifts out among the hulls as the clouds open.',
        'slow pull back and up',
        'gulls, rigging knocking',
        ['boat', 'harbour'],
        12,
      ),
    ],
  },
  takes: {},
};

const market: Description = {
  idea: {
    text: 'A woman in a yellow raincoat crosses a night market',
    seconds: 30,
    aspect: '16:9',
  },
  bible: {
    look: {
      style: 'Cinematic night photography, shallow depth of field, practical lights',
      mood: 'Busy and warm against the cold rain',
      camera: 'Steadicam at shoulder height, one continuous take',
    },
    references: [
      {
        id: 'ana',
        name: 'Ana',
        description: 'A young woman in a yellow raincoat, hood up, short black hair.',
      },
      {
        id: 'vendor',
        name: 'The vendor',
        description: 'An older man in a brown apron behind a fruit stall.',
      },
      {
        id: 'market',
        name: 'The market',
        description:
          'A narrow lane of food stalls under red and yellow signs, wet concrete, hanging bulbs.',
      },
    ],
  },
  storyboard: {
    opening: {
      id: 'k0',
      description: 'Ana at the market’s entrance in the rain, the lit stalls behind her.',
      shows: ['ana', 'market'],
    },
    segments: [
      part(
        's1',
        'Ana steps in from the rain under the first awning, shaking water from her hood.',
        'tracking from her left at walking pace',
        'rain on canvas, a crowd, sizzling woks',
        ['ana', 'market'],
        5,
      ),
      part(
        's2',
        'She walks past the noodle stall, steam crossing her face.',
        'tracking from her left',
        'woks, a radio playing',
        ['ana', 'market'],
        5,
      ),
      part(
        's3',
        'She slows at a fruit stall and points at the lychees.',
        'settling beside her',
        'the crowd, rain on the awning',
        ['ana', 'vendor', 'market'],
        5,
        [{ speaker: 'ana', text: 'Two of those, please.' }],
      ),
      part(
        's4',
        'The vendor bags the fruit and hands it over the counter.',
        'over her shoulder',
        'paper rustling',
        ['ana', 'vendor', 'market'],
        5,
        [{ speaker: 'vendor', text: 'Careful, the bag is wet.' }],
      ),
      part(
        's5',
        'Ana tucks the bag inside her coat and walks on.',
        'tracking from her left again',
        'footsteps on wet concrete',
        ['ana', 'market'],
        5,
      ),
      part(
        's6',
        'She reaches the far end of the market and looks back at the lights.',
        'slowing, then holding',
        'the market fading behind the rain',
        ['ana', 'market'],
        5,
      ),
    ],
  },
  takes: {},
};

const made = (...ids: string[]): Record<string, Fact> =>
  Object.fromEntries(ids.map((id) => [id, { status: 'made' }]));
const each = (status: PartStatus, reason?: string): Fact =>
  reason ? { status, reason } : { status };

const idle = { kind: 'idle' } as const;
const madeWriter = each('made');
const foxStills = made('mira', 'river', 'pines', 'k0');

export const fixtureFilms = (): FixtureFilm[] => [
  {
    id: 'fx-market',
    title: market.idea.text,
    world: 'market',
    description: market,
    version: 58,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: made('ana', 'vendor', 'market', 'k0', 's1', 's2', 's3', 's4', 's5', 's6', 'film'),
    extra: 0,
    joined: marketOutput,
  },
  {
    id: 'fx-fox-plate',
    title: 'The fox, every keyframe in one fixed shot',
    world: 'fox',
    description: foxStudy,
    version: 21,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: { ...foxStills, ...made('s1', 's2', 's3', 'film') },
    extra: 0,
    joined: foxPlateOutput,
  },
  {
    id: 'fx-fox-extend',
    title: 'The fox, extended by the model',
    world: 'fox',
    description: foxStudy,
    version: 19,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: { ...foxStills, ...made('s1', 's2', 's3', 'film') },
    extra: 0,
    joined: foxExtendOutput,
  },
  {
    id: 'fx-judged',
    title: 'The fox, judged by the newer measures',
    world: 'fox',
    description: fox,
    version: 44,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: {
      ...foxStills,
      ...made(...fox.storyboard.segments.map((segment) => segment.id), 'film'),
    },
    extra: 0,
  },
  {
    id: 'fx-rendering',
    title: 'The fox, rendering',
    world: 'fox',
    description: fox,
    version: 41,
    revision: 1,
    run: { kind: 'running', budget: 5_600_000, until: 'film', spentBefore: 58_400 },
    writer: madeWriter,
    facts: { ...foxStills, ...made('s1', 's2'), s3: each('submitted') },
    extra: 0,
  },
  {
    id: 'fx-failed',
    title: 'The fox, one part refused',
    world: 'fox',
    description: fox,
    version: 52,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: {
      ...foxStills,
      ...made('s1', 's2'),
      s3: each('failed', 'refused: the output was flagged by the content checker (frame 112)'),
    },
    extra: 0,
  },
  {
    id: 'fx-unknown',
    title: 'The fox, one outcome unknown',
    world: 'fox',
    description: fox,
    version: 48,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: {
      ...foxStills,
      ...made('s1', 's2', 's3'),
      s4: each('unknown', 'the connection reset before the provider answered the request'),
    },
    extra: 0,
  },
  {
    id: 'fx-halted',
    title: boat.idea.text,
    world: 'boat',
    description: boat,
    version: 37,
    revision: 1,
    run: { kind: 'halted', reason: 'budget', needs: 494_080 },
    writer: madeWriter,
    facts: made('boat', 'gutter', 'harbour', 'k0', 's1', 's2'),
    extra: 0,
  },
  {
    id: 'fx-keyframes',
    title: 'The paper boat, the opening frame first',
    world: 'boat',
    description: boat,
    version: 15,
    revision: 1,
    run: { kind: 'running', budget: 200_000, until: 'keyframes', spentBefore: 23_400 },
    writer: madeWriter,
    facts: { ...made('boat', 'gutter', 'harbour'), k0: each('submitted') },
    extra: 0,
  },
  {
    id: 'fx-look',
    title: 'The fox, the look drawn',
    world: 'fox',
    description: fox,
    version: 9,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: foxStills,
    extra: 0,
  },
  {
    id: 'fx-storyboard',
    title: 'The fox, storyboard to read',
    world: 'fox',
    description: fox,
    version: 2,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: {},
    extra: 0,
  },
  {
    id: 'fx-stale',
    title: 'The fox, changed in another tab',
    world: 'fox',
    description: fox,
    version: 2,
    revision: 1,
    run: idle,
    writer: madeWriter,
    facts: {},
    extra: 0,
  },
  {
    id: 'fx-drafting',
    title: 'A lighthouse keeper’s last night before the light goes automatic',
    world: 'fox',
    description: null,
    version: 1,
    revision: 0,
    run: { kind: 'running', budget: 100_000, until: 'draft', spentBefore: 0 },
    writer: each('submitted'),
    facts: {},
    extra: 0,
  },
  {
    id: 'fx-draft-broken',
    title: 'A choir of street lamps sings the city to sleep',
    world: 'fox',
    description: null,
    version: 3,
    revision: 0,
    run: idle,
    writer: each(
      'failed',
      'broken: the answer did not match the storyboard: segment s4 lasts 18 s, the model makes 0.92 to 15 s',
    ),
    facts: {},
    extra: 23_400,
  },
];

/** The descriptions a new film is drafted into, by aspect. */
export const drafts = { fox, boat };

const models = {
  writer: 'writer-openrouter',
  reference: 'flux-2-flash',
  keyframe: 'flux-2-flash-edit',
  opening: 'h3-max-reference-to-video',
  segment: 'h3-max-reference-to-video',
};

const extend = { ...models, segment: 'h3-max-extend' };
const turbo = {
  ...models,
  opening: 'h3-max-turbo-image-to-video',
  segment: 'h3-max-turbo-image-to-video',
};
const official = { ...models, opening: 'h3-image-to-video', segment: 'h3-image-to-video' };

// The profiles the API lists, in its order and by main's names, with the price of a second the
// library gives each: those that continue by extend first.
export const fixtureProfiles: ProfileCard[] = [
  {
    name: 'film-extend',
    height: 768,
    segment: 10,
    least: 45,
    perSecond: 80_000,
    continues: 'extend',
    models: extend,
  },
  {
    name: 'smoke',
    height: 480,
    segment: 3,
    least: 9,
    perSecond: 50_000,
    continues: 'extend',
    models: extend,
  },
  {
    name: 'eval-h3-max-extend-480p',
    height: 480,
    segment: 4,
    least: 12,
    perSecond: 50_000,
    continues: 'extend',
    models: extend,
  },
  {
    name: 'film',
    height: 768,
    segment: 10,
    least: 45,
    perSecond: 107_664,
    continues: 'frame',
    models,
  },
  {
    name: 'film-without-motion',
    height: 768,
    segment: 10,
    least: 45,
    perSecond: 81_120,
    continues: 'frame',
    models,
  },
  {
    name: 'film-h3-max-turbo-image-to-video',
    height: 768,
    segment: 10,
    least: 45,
    perSecond: 40_000,
    continues: 'frame',
    models: turbo,
  },
  {
    name: 'eval-h3-image-to-video-480p',
    height: 480,
    segment: 5,
    least: 15,
    perSecond: 50_000,
    continues: 'frame',
    models: official,
  },
  {
    name: 'eval-h3-max-reference-to-video-480p',
    height: 480,
    segment: 4,
    least: 12,
    perSecond: 75_900,
    continues: 'frame',
    models,
  },
  {
    name: 'eval-h3-max-reference-to-video-768p',
    height: 768,
    segment: 4,
    least: 12,
    perSecond: 149_160,
    continues: 'frame',
    models,
  },
  {
    name: 'eval-h3-max-turbo-image-to-video-480p',
    height: 480,
    segment: 4,
    least: 12,
    perSecond: 25_000,
    continues: 'frame',
    models: turbo,
  },
];
