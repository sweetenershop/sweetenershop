import type { Subliminal } from '../types';

export const HERO_ARTWORK = '/src/assets/images/hero_sweetener_ribbon_1798045307508.jpg';
export const SHOP_ARTWORK = '/src/assets/images/shop_custom_atelier_1798045309164.jpg';

export const FALLBACK_ARTWORK_BY_ID: Record<string, string> = {
  'i-want-it-i-am-it': '/src/assets/images/sub_booster_water_1798045309657.jpg',
  'eyes-give-cuteness-aggression': '/src/assets/images/sub_eyes_doll_1798045309456.jpg',
  'did-you-get-a-nose-job': '/src/assets/images/sub_nose_sculpt_1798045308047.jpg',
  'so-tea-the-british-are-coming': '/src/assets/images/sub_waist_silk_1798045308639.jpg',
};

export const LEGACY_SUBLIMINAL_IDS = [
  'so-tea-british',
  'cuteness-aggression-eyes',
  'pure-sweetness-booster',
];

export const DEFAULT_FORMULA_NOTE =
  'all affirmations use my “are” over “have” concept. they are repeated in 2x speed and layered at least four x seven times over the span of the video.';

export const INITIAL_SUBLIMINALS: Subliminal[] = [
  {
    id: 'i-want-it-i-am-it',
    title: 'i\u0336 w\u0336a\u0336n\u0336t\u0336 i\u0336t\u0336. i am it.',
    slug: 'i-want-it-i-am-it',
    category: 'boosters',
    durationLabel: '1:10',
    youtubeUrl: 'https://youtu.be/7JJYfrCgBpE',
    youtubeId: '7JJYfrCgBpE',
    thumbnailUrl: 'https://i.ytimg.com/vi/7JJYfrCgBpE/maxresdefault.jpg',
    tagline:
      'subliminal booster ! you don’t have to wish it. you just are it. this subliminal is meant to combat a negative mindset around your manifestation abilities.',
    audioNote: DEFAULT_FORMULA_NOTE,
    benefits: [
      'the embodiment of your manifestations.',
      'the moment you listen to a subliminal, you are reminded how quickly you get results.',
      'a person that gets immediate results from all affirmations you think, write, speak or listen to.',
      'a person that gets immediate results from all subliminals you listen to.',
      'your mind is powerful.',
      'so powerful.',
      'spiritually aligned with manifesting.',
      'vibrate on the same frequency as manifesting and enlightenment.',
      'a person with a powerful spirituality that makes everything you desire come to life.',
    ],
    affirmations: [
      'i am the embodiment of my manifestations.',
      'the moment i listen to a subliminal, i am reminded how quickly i get results.',
      'i am a person that gets immediate results from all affirmations i think, write, speak, or listen to.',
      'i am a person that gets immediate results from all subliminals i listen to.',
      'my mind is powerful. so powerful.',
      'i am spiritually aligned with manifesting.',
      'i vibrate on the same frequency as manifesting and enlightenment.',
      'i am a person with a powerful spirituality that makes everything i desire come to life.',
    ],
    featured: true,
  },
  {
    id: 'eyes-give-cuteness-aggression',
    title: 'eyes give cuteness aggression',
    slug: 'eyes-give-cuteness-aggression',
    category: 'face',
    durationLabel: '2:13',
    youtubeUrl: 'https://youtu.be/dmFmJwjqMOQ',
    youtubeId: 'dmFmJwjqMOQ',
    thumbnailUrl: 'https://i.ytimg.com/vi/dmFmJwjqMOQ/maxresdefault.jpg',
    tagline:
      'big doll-like eyes subliminal ! you don’t have to wish it. you just are it. this subliminal is meant to give you large dolly eyes with thick, long, curled lashes.',
    audioNote: DEFAULT_FORMULA_NOTE,
    benefits: [
      'a person with eyes that are huge and doll-like.',
      'your eyes are rounded and lifted.',
      'eyes with a positive upward tilt.',
      'eyes are the largest most noticeable feature on your face.',
      'top eyelashes are extremely long, curved and thick.',
      'bottom eyelashes are long, curved and thick.',
      'big eyes fit proportionately on your face.',
      'iris’ are large and take up more space than the whites of your eyes.',
      'irises take up 2/3 compared to the whites of your eyes.',
      'eyes are cute and doll-like.',
      'people always compliment you on your big, doll-like eyes.',
      'people always compliment you on your extremely long, curved, lifted eyelashes.',
      'people always notice how large and cute your eyes are.',
      'eyes are beautiful and people always compliment you on their beauty.',
    ],
    affirmations: [
      'i am a person with eyes that are huge and doll-like.',
      'my eyes are rounded and lifted.',
      'my eyes are tilted softly upward with a positive tilt.',
      'my eyes are the largest, most noticeable feature on my face.',
      'my top eyelashes are extremely long, curved, and thick.',
      'my bottom eyelashes are long, curved, and thick.',
      'my big eyes fit proportionately on my face.',
      'my irises are large and take up more space than the whites of my eyes.',
      'my irises take up two-thirds compared to the whites of my eyes.',
      'my eyes are cute and doll-like.',
      'people always compliment me on my big, doll-like eyes.',
      'people always compliment me on my extremely long, curved, lifted eyelashes.',
      'people always notice how large and cute my eyes are.',
      'my eyes are beautiful and people always compliment me on their beauty.',
    ],
    featured: true,
  },
  {
    id: 'did-you-get-a-nose-job',
    title: 'did you get a nose job?',
    slug: 'did-you-get-a-nose-job',
    category: 'face',
    durationLabel: '2:01',
    youtubeUrl: 'https://youtu.be/-jb8OLJYwjc',
    youtubeId: '-jb8OLJYwjc',
    thumbnailUrl: 'https://i.ytimg.com/vi/-jb8OLJYwjc/maxresdefault.jpg',
    tagline:
      'small lightly sloped nose subliminal ! you don’t have to wish it. you just are it. this subliminal is meant to give you a small nose.',
    audioNote: DEFAULT_FORMULA_NOTE,
    benefits: [
      'nose is beautiful, small and narrow.',
      'nose tip is beautiful, small and narrow.',
      'nostrils are beautiful, narrow and slender.',
      'nose is a gorgeous, slender, small shape.',
      'nose bridge is cute, slender and straight.',
      'nose sits straight and beautifully on your face.',
      'nose is symmetrical and gorgeous.',
      'nose is a beautiful, feminine, small, attractive shape.',
      'nose bridge is high and has a slight curve and slope.',
      'side profile is feminine and doll-like.',
      'nose is straight and slightly sloped from the side.',
      'nose is tiny from the front and from the side.',
      'small and feminine nose fits beautifully on your face.',
      'the embodiment of your beautiful small nose.',
      'healed from all doubts, insecurities or judgements you have about your nose.',
      'confident, grateful and happy for your small nose.',
    ],
    affirmations: [
      'my nose is beautiful, small, and narrow.',
      'my nose tip is beautiful, small, and narrow.',
      'my nostrils are beautiful, narrow, and slender.',
      'my nose is a gorgeous, slender, small shape.',
      'my nose bridge is cute, slender, and straight.',
      'my nose sits straight and beautifully on my face.',
      'my nose is symmetrical and gorgeous.',
      'my nose is a beautiful, feminine, small, attractive shape.',
      'my nose bridge is high with a slight curve and slope.',
      'my side profile is feminine and doll-like.',
      'my nose is straight and slightly sloped from the side.',
      'my nose is tiny from the front and from the side.',
      'my small and feminine nose fits beautifully on my face.',
      'i am the embodiment of my beautiful small nose.',
      'i am healed from all doubts, insecurities, or judgements around my nose.',
      'i am confident, grateful, and happy for my small nose.',
    ],
    featured: true,
  },
  {
    id: 'so-tea-the-british-are-coming',
    title: 'so tea the british are coming',
    slug: 'so-tea-the-british-are-coming',
    category: 'body',
    durationLabel: '2:03',
    youtubeUrl: 'https://youtu.be/qOtk-mwgVqU',
    youtubeId: 'qOtk-mwgVqU',
    thumbnailUrl: 'https://i.ytimg.com/vi/qOtk-mwgVqU/maxresdefault.jpg',
    tagline:
      'slim hourglass body subliminal ! you don’t have to wish it. you just are it. this subliminal is meant to make you more confident in your body and give you a slim, hourglass body shape.',
    audioNote: DEFAULT_FORMULA_NOTE,
    benefits: [
      'shoulders are the same width as your hips.',
      'shoulders are straight and elegant.',
      'arms are slim, toned and elegant.',
      'neck is straight and elegant.',
      'bust is your desired size, shape and lifted.',
      'waist is slim, sculpted and balanced.',
      'hips flare out in a gorgeous rounded shape.',
      'hip bones support your rounded hips shape.',
      'hips are full and rounded.',
      'shape of your pelvis bones supports rounded, full, smooth, wide hips.',
      'butt is rounded and lifted, noticeably defined.',
      'butt is a gorgeous upside-down heart shape.',
      'stomach is flat, smooth and comfortable.',
      'legs are medium sized and softly proportioned.',
      'calves are slim and straight.',
      'silhouette from all sides is a flattering slim, hourglass shape.',
      'body is healthy and healed.',
    ],
    affirmations: [
      'my shoulders are the same width as my hips.',
      'my shoulders are straight and elegant.',
      'my arms are slim, toned, and elegant.',
      'my neck is straight and elegant.',
      'my bust is my desired size, shape, and lifted.',
      'my waist is slim, sculpted, and balanced.',
      'my hips flare out in a gorgeous rounded shape.',
      'my hip bones support my rounded hips shape.',
      'my hips are full and rounded.',
      'the shape of my pelvis bones supports rounded, full, smooth, wide hips.',
      'my butt is rounded and lifted, noticeably defined.',
      'my butt is a gorgeous upside-down heart shape.',
      'my stomach is flat, smooth, and comfortable.',
      'my legs are medium sized and softly proportioned.',
      'my calves are slim and straight.',
      'my silhouette from all sides is a flattering slim, hourglass shape.',
      'my body is healthy and healed.',
    ],
    featured: true,
  },
];

export const ARE_OVER_HAVE_PHILOSOPHY =
  'i believe in the concept of: believing you “have” something means it is existing “outside” of you, while believing you “are” something means it exists “within” you. it becomes one with your identity, not something that exists separate of you. i tailor all of my affirmations to always exclude “have” for that exact reason.';

export const LISTENING_TIPS = [
  'listen to the lowest volume possible on your device. i’ve noticed that the best is actually having the volume so low you forget you have the subliminal on. this helps you detach without slowing down the process.',
  'if you’re feeling obsessive over the results, open a journal or get a piece of paper and a pen and write down all affirmations three times while saying them out loud. writing and speaking is a powerful tool for manifesting.',
  'you can listen however many times you want a day, but if you notice yourself getting tired or feeling fatigued, stop listening and rest properly. some people are more sensitive than others, so take a break if needed.',
  'results may vary depending on the theory i call “manifestation pyramid”. the higher your base is on the tier (positive mindset, neutral mindset, negative mindset), the faster your reality will shift. though for any actual substantial results it’ll take up to a week max of consistent listening.',
  'headphones/earbuds are preferred when listening. drink lots of water! stay resting, being active, and eating. the body needs fuel to manifest peeps!',
  'start by listening to one subliminal/subliminal topic the first week and subsequently you can add one more subliminal to your playlist weekly.',
  'write down your desires like they are goals you’ve already achieved.',
];

export const BOOSTER_PRACTICES: { title: string; detail: string }[] = [
  {
    title: 'visualizing',
    detail:
      'not daydreaming — see yourself experiencing your desired results, or use pinterest boards as inspo. i’ve manifested a lot by editing things into my own photos.',
  },
  {
    title: 'assuming',
    detail:
      'act as if you already are living the results you want — how you would feel and talk. this doesn’t mean spending beyond your means if you’re manifesting abundance; it’s in the small details like feeling more secure when shopping groceries or not obsessing over lack.',
  },
  {
    title: 'positive self-talk',
    detail:
      'doing this literally changed what frequency i vibrate on. it is so important how you talk about things. every time you notice negative talk, immediately flip it to positive: “i always experience good things / good things happen to me”.',
  },
];

export const CHANNEL_POEM = [
  'when life deals us cards',
  'make everything taste like it is salt',
  'then you come through like the sweetener you are',
  'to bring the bitter taste',
  'to a halt',
];

export const MEDICAL_DISCLAIMER =
  'my subliminals are not replacements for actual medical care. always seek a doctor’s care if you’re in need. subliminals are an addition, not a substitute.';
