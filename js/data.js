/* =========================================================
   Instagram — prototype data
   Deterministic SVG artwork + demo content.
   Everything here is local. Supabase wiring lives in config.js.
   ========================================================= */

(function () {
  'use strict';

  const PALETTES = [
    ['#ff9a9e', '#fad0c4', '#fbc2eb'],
    ['#a18cd1', '#fbc2eb', '#8ec5fc'],
    ['#f6d365', '#fda085', '#f093fb'],
    ['#84fab0', '#8fd3f4', '#a6c1ee'],
    ['#ffecd2', '#fcb69f', '#ff8177'],
    ['#667eea', '#764ba2', '#f093fb'],
    ['#f7971e', '#ffd200', '#ff6a00'],
    ['#ee9ca7', '#ffdde1', '#c86dd7'],
    ['#43cea2', '#185a9d', '#7f7fd5'],
    ['#2193b0', '#6dd5ed', '#0f2027'],
    ['#134e5e', '#71b280', '#a8e063'],
    ['#c94b4b', '#4b134f', '#f9d423'],
    ['#232526', '#414345', '#8e9eab'],
    ['#ff512f', '#dd2476', '#ffd86f']
  ];

  function hash(str) {
    let h = 2166136261;
    const text = String(str);
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function random() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const artCache = new Map();

  function art(seed, ratio = '4/5') {
    const key = seed + '|' + ratio;
    if (artCache.has(key)) return artCache.get(key);

    const h = hash(seed);
    const p = PALETTES[h % PALETTES.length];
    const rand = mulberry32(h);
    const [rw, rh] = ratio.split('/').map(Number);
    const W = 1080;
    const H = Math.round((W * rh) / rw);
    const blur = Math.round(W * 0.085);

    const blobs = [0, 1, 2].map(function () {
      return {
        cx: Math.round(W * (0.05 + rand() * 0.95)),
        cy: Math.round(H * (0.05 + rand() * 0.95)),
        r: Math.round(W * (0.22 + rand() * 0.3)),
        o: (0.55 + rand() * 0.3).toFixed(2)
      };
    });

    const ring1 = {
      cx: Math.round(W * (0.12 + rand() * 0.7)),
      cy: Math.round(H * (0.12 + rand() * 0.7)),
      r: Math.round(W * (0.16 + rand() * 0.18))
    };
    const ring2 = {
      cx: Math.round(W * (0.2 + rand() * 0.6)),
      cy: Math.round(H * (0.2 + rand() * 0.6)),
      r: Math.round(W * (0.3 + rand() * 0.22))
    };

    const dots = [];
    for (let i = 0; i < 26; i += 1) {
      dots.push(
        '<circle cx="' + Math.round(rand() * W) + '" cy="' + Math.round(rand() * H) +
        '" r="' + (1.4 + rand() * 2.4).toFixed(1) + '" fill="#fff" fill-opacity="' +
        (0.18 + rand() * 0.35).toFixed(2) + '" />'
      );
    }

    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">' +
        '<defs>' +
          '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="' + p[0] + '"/>' +
            '<stop offset="1" stop-color="' + p[1] + '"/>' +
          '</linearGradient>' +
          '<filter id="soft" x="-40%" y="-40%" width="180%" height="180%">' +
            '<feGaussianBlur stdDeviation="' + blur + '"/>' +
          '</filter>' +
          '<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0.55" stop-color="#000" stop-opacity="0"/>' +
            '<stop offset="1" stop-color="#000" stop-opacity="0.22"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect width="' + W + '" height="' + H + '" fill="url(#bg)"/>' +
        '<g filter="url(#soft)">' +
          blobs.map(function (b) {
            return '<circle cx="' + b.cx + '" cy="' + b.cy + '" r="' + b.r + '" fill="' + p[2] + '" opacity="' + b.o + '"/>';
          }).join('') +
        '</g>' +
        '<circle cx="' + ring1.cx + '" cy="' + ring1.cy + '" r="' + ring1.r + '" fill="none" stroke="#fff" stroke-opacity="0.32" stroke-width="' + Math.round(W * 0.005) + '"/>' +
        '<circle cx="' + ring2.cx + '" cy="' + ring2.cy + '" r="' + ring2.r + '" fill="none" stroke="#fff" stroke-opacity="0.18" stroke-width="' + Math.round(W * 0.0025) + '"/>' +
        '<g>' + dots.join('') + '</g>' +
        '<rect width="' + W + '" height="' + H + '" fill="url(#fade)"/>' +
      '</svg>';

    const uri = 'data:image/svg+xml,' + encodeURIComponent(svg);
    artCache.set(key, uri);
    return uri;
  }

  const avatarCache = new Map();

  function avatar(name, seed) {
    const key = name + '|' + seed;
    if (avatarCache.has(key)) return avatarCache.get(key);

    const h = hash(seed || name);
    const p = PALETTES[h % PALETTES.length];
    const initials = String(name)
      .trim()
      .split(/\s+/)
      .map(function (part) { return part.charAt(0); })
      .slice(0, 2)
      .join('')
      .toUpperCase()
      .replace(/[&<>"']/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
      });

    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">' +
        '<defs>' +
          '<linearGradient id="a" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="' + p[0] + '"/>' +
            '<stop offset="0.55" stop-color="' + p[1] + '"/>' +
            '<stop offset="1" stop-color="' + p[2] + '"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect width="240" height="240" fill="url(#a)"/>' +
        '<circle cx="196" cy="42" r="70" fill="#fff" opacity="0.12"/>' +
        '<circle cx="38" cy="210" r="84" fill="#000" opacity="0.1"/>' +
        '<text x="120" y="126" text-anchor="middle" dominant-baseline="middle" ' +
          'font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="88" font-weight="600" ' +
          'letter-spacing="-3" fill="#ffffff" fill-opacity="0.94">' + initials + '</text>' +
      '</svg>';

    const uri = 'data:image/svg+xml,' + encodeURIComponent(svg);
    avatarCache.set(key, uri);
    return uri;
  }

  function hoursAgo(hours) {
    return Date.now() - Math.round(hours * 3600000);
  }

  const users = [
    {
      handle: 'alex.rivera',
      name: 'Alex Rivera',
      bio: 'Design-minded developer building small tools for the web. Currently exploring type, motion and very good coffee.',
      location: 'Lisbon, Portugal',
      website: 'alexrivera.dev',
      followers: 1284,
      following: 312,
      verified: false,
      avatarSeed: 'alex-rivera'
    },
    {
      handle: 'maya.codes',
      name: 'Maya Chen',
      bio: 'Product designer · systems, onboarding, and the tiny details.',
      location: 'Berlin, Germany',
      website: 'maya.design',
      followers: 48200,
      following: 612,
      verified: true,
      avatarSeed: 'maya-chen'
    },
    {
      handle: 'theo.frames',
      name: 'Theo Bennett',
      bio: 'Photographer. Coastlines, film grain, and early mornings.',
      location: 'Ericeira, Portugal',
      website: 'theoframes.com',
      followers: 23100,
      following: 489,
      verified: false,
      avatarSeed: 'theo-bennett'
    },
    {
      handle: 'sana.eats',
      name: 'Sana Kapoor',
      bio: 'Food writer · market hauls & weeknight pasta.',
      location: 'Mumbai, India',
      website: 'sanaeats.co',
      followers: 15600,
      following: 731,
      verified: false,
      avatarSeed: 'sana-kapoor'
    },
    {
      handle: 'jonas.trail',
      name: 'Jonas Weber',
      bio: 'Trail runner & outdoor guide. 36 hours on the ridge is a good weekend.',
      location: 'Innsbruck, Austria',
      website: 'jonastrail.com',
      followers: 9840,
      following: 388,
      verified: false,
      avatarSeed: 'jonas-weber'
    },
    {
      handle: 'priya.types',
      name: 'Priya Nair',
      bio: 'Type designer. Specimens, curves, and kerning at 3am.',
      location: 'Bangalore, India',
      website: 'priyatypes.in',
      followers: 34200,
      following: 204,
      verified: true,
      avatarSeed: 'priya-nair'
    },
    {
      handle: 'leo.builds',
      name: 'Leo Martins',
      bio: 'Indie dev shipping small tools. 300 users and counting.',
      location: 'São Paulo, Brazil',
      website: 'leobuilds.dev',
      followers: 5400,
      following: 921,
      verified: false,
      avatarSeed: 'leo-martins'
    },
    {
      handle: 'nina.paints',
      name: 'Nina Rossi',
      bio: 'Illustrator · sketchbooks, gouache, and quiet mornings.',
      location: 'Milan, Italy',
      website: 'ninapaints.it',
      followers: 12700,
      following: 455,
      verified: false,
      avatarSeed: 'nina-rossi'
    }
  ];

  const posts = [
    {
      id: 'p_onboarding',
      author: 'maya.codes',
      seed: 'onboarding-flow',
      ratio: '4/5',
      caption: 'Spent the morning rebuilding our onboarding flow. Fewer steps, clearer words, and one very satisfying progress bar. ✨',
      location: 'Berlin, Germany',
      tag: 'Design',
      likes: 3421,
      liked: false,
      extraComments: 128,
      createdAt: hoursAgo(2),
      comments: [
        { user: 'priya.types', text: 'The progress bar is doing a lot of work here. Love it.', createdAt: hoursAgo(1.6) },
        { user: 'alex.rivera', text: 'Fewer steps is always the right answer.', createdAt: hoursAgo(1.2) },
        { user: 'leo.builds', text: 'Stealing this pattern for my next build.', createdAt: hoursAgo(0.7) }
      ]
    },
    {
      id: 'p_coast',
      author: 'theo.frames',
      seed: 'atlantic-golden-hour',
      ratio: '1/1',
      caption: 'Golden hour on the west coast. No filter, just salt air and a very patient friend.',
      location: 'Ericeira, Portugal',
      tag: 'Travel',
      likes: 8912,
      liked: false,
      extraComments: 214,
      createdAt: hoursAgo(5),
      comments: [
        { user: 'nina.paints', text: 'That light. 😍', createdAt: hoursAgo(4.4) },
        { user: 'jonas.trail', text: 'Adding this spot to the list.', createdAt: hoursAgo(3.1) }
      ]
    },
    {
      id: 'p_market',
      author: 'sana.eats',
      seed: 'sunday-market',
      ratio: '4/5',
      caption: 'Sunday market haul → tonight\'s pasta. The tomatoes were unreasonably good.',
      location: 'Mumbai, India',
      tag: 'Food',
      likes: 1204,
      liked: false,
      extraComments: 64,
      createdAt: hoursAgo(8),
      comments: [
        { user: 'maya.codes', text: 'Recipe please 🙏', createdAt: hoursAgo(7.2) },
        { user: 'alex.rivera', text: 'Those tomatoes look like a personality trait.', createdAt: hoursAgo(6.5) }
      ]
    },
    {
      id: 'p_ridge',
      author: 'jonas.trail',
      seed: 'ridge-36-hours',
      ratio: '3/4',
      caption: '36 hours on the ridge. Legs are done, head is clear.',
      location: 'Innsbruck, Austria',
      tag: 'Outdoors',
      likes: 5640,
      liked: false,
      extraComments: 97,
      createdAt: hoursAgo(12),
      comments: [
        { user: 'theo.frames', text: 'The kind of tired that fixes everything.', createdAt: hoursAgo(11.2) },
        { user: 'sana.eats', text: 'Please tell me you packed snacks.', createdAt: hoursAgo(10.4) }
      ]
    },
    {
      id: 'p_specimen',
      author: 'priya.types',
      seed: 'display-specimen',
      ratio: '1/1',
      caption: 'New display face, first specimens. The lowercase g finally behaves.',
      location: 'Bangalore, India',
      tag: 'Design',
      likes: 2890,
      liked: false,
      extraComments: 52,
      createdAt: hoursAgo(15),
      comments: [
        { user: 'maya.codes', text: 'That g is immaculate.', createdAt: hoursAgo(14.3) },
        { user: 'nina.paints', text: 'Need this on a book cover immediately.', createdAt: hoursAgo(13.1) }
      ]
    },
    {
      id: 'p_tool',
      author: 'leo.builds',
      seed: 'tiny-tool-launch',
      ratio: '4/5',
      caption: 'Shipped a tiny tool this weekend. 300 users already — thanks for trying it out.',
      location: 'São Paulo, Brazil',
      tag: 'Tech',
      likes: 742,
      liked: false,
      extraComments: 31,
      createdAt: hoursAgo(20),
      comments: [
        { user: 'alex.rivera', text: 'Congrats! Shipping is the hard part.', createdAt: hoursAgo(19.2) },
        { user: 'priya.types', text: 'The empty state is a nice touch.', createdAt: hoursAgo(18.4) }
      ]
    },
    {
      id: 'p_sketchbook',
      author: 'nina.paints',
      seed: 'sketchbook-page-47',
      ratio: '1/1',
      caption: 'Sketchbook page 47. Gouache, 20 minutes, zero plans.',
      location: 'Milan, Italy',
      tag: 'Design',
      likes: 4102,
      liked: false,
      extraComments: 88,
      createdAt: hoursAgo(26),
      comments: [
        { user: 'theo.frames', text: 'The color story here is unreal.', createdAt: hoursAgo(25.1) },
        { user: 'maya.codes', text: '20 minutes?! Incredible.', createdAt: hoursAgo(24.3) }
      ]
    },
    {
      id: 'p_desk',
      author: 'alex.rivera',
      seed: 'desk-refresh',
      ratio: '4/5',
      caption: 'Desk refresh — finally minimal. One monitor, one notebook, one very opinionated lamp.',
      location: 'Lisbon, Portugal',
      tag: 'Tech',
      likes: 218,
      liked: false,
      extraComments: 12,
      createdAt: hoursAgo(44),
      comments: [
        { user: 'leo.builds', text: 'The lamp is the main character.', createdAt: hoursAgo(43.2) },
        { user: 'sana.eats', text: 'Clean setup. Where is the coffee?', createdAt: hoursAgo(42.1) }
      ]
    }
  ];

  const stories = [
    { user: 'maya.codes', seed: 'story-maya-1', caption: 'Morning critique notes ☕️', createdAt: hoursAgo(1), seen: false },
    { user: 'theo.frames', seed: 'story-theo-1', caption: 'First light, before the surf.', createdAt: hoursAgo(3), seen: false },
    { user: 'sana.eats', seed: 'story-sana-1', caption: 'Market run. Tomatoes secured.', createdAt: hoursAgo(5), seen: false },
    { user: 'jonas.trail', seed: 'story-jonas-1', caption: 'Ridge line at 6:12am.', createdAt: hoursAgo(7), seen: true },
    { user: 'priya.types', seed: 'story-priya-1', caption: 'Kerning session, take 12.', createdAt: hoursAgo(9), seen: false },
    { user: 'nina.paints', seed: 'story-nina-1', caption: 'Gouache drying on the windowsill.', createdAt: hoursAgo(11), seen: true }
  ];

  const notifications = [
    {
      id: 'n_1',
      type: 'like',
      actor: 'maya.codes',
      postId: 'p_desk',
      read: false,
      createdAt: hoursAgo(0.1)
    },
    {
      id: 'n_2',
      type: 'follow',
      actor: 'theo.frames',
      read: false,
      createdAt: hoursAgo(0.4)
    },
    {
      id: 'n_3',
      type: 'comment',
      actor: 'sana.eats',
      postId: 'p_desk',
      text: 'This setup is so clean 🔥',
      read: false,
      createdAt: hoursAgo(1.1)
    },
    {
      id: 'n_4',
      type: 'mention',
      actor: 'priya.types',
      postId: 'p_specimen',
      read: true,
      createdAt: hoursAgo(3)
    },
    {
      id: 'n_5',
      type: 'like',
      actor: 'jonas.trail',
      postId: 'p_tool',
      read: true,
      createdAt: hoursAgo(5)
    },
    {
      id: 'n_6',
      type: 'follow',
      actor: 'nina.paints',
      read: true,
      createdAt: hoursAgo(24)
    }
  ];

  const chats = [
    {
      id: 'maya.codes',
      user: 'maya.codes',
      unread: 2,
      messages: [
        { from: 'them', text: 'Hey! Loved the desk post — the lamp is perfect.', createdAt: hoursAgo(3.4) },
        { from: 'me', text: 'Thank you! It only took three returns to get right 😅', createdAt: hoursAgo(3.2) },
        { from: 'them', text: 'Worth it. Are you free to look at the onboarding flow this week?', createdAt: hoursAgo(0.6) },
        { from: 'them', text: 'I think your feedback would unlock the last screen.', createdAt: hoursAgo(0.55) }
      ]
    },
    {
      id: 'theo.frames',
      user: 'theo.frames',
      unread: 1,
      messages: [
        { from: 'me', text: 'Those shots from Ericeira are unreal. Film or digital?', createdAt: hoursAgo(6.2) },
        { from: 'them', text: 'Portra 400. The light did most of the work.', createdAt: hoursAgo(5.8) },
        { from: 'them', text: 'Sending you the frame I almost posted.', createdAt: hoursAgo(1.2) }
      ]
    },
    {
      id: 'sana.eats',
      user: 'sana.eats',
      unread: 0,
      messages: [
        { from: 'them', text: 'Pasta recipe incoming: 4 ingredients, 20 minutes.', createdAt: hoursAgo(22) },
        { from: 'me', text: 'This is exactly the energy I needed today.', createdAt: hoursAgo(21.5) },
        { from: 'them', text: 'Report back with photos 🍝', createdAt: hoursAgo(21) }
      ]
    },
    {
      id: 'jonas.trail',
      user: 'jonas.trail',
      unread: 0,
      messages: [
        { from: 'them', text: 'Ridge hike next month? Two nights, easy pace.', createdAt: hoursAgo(48) },
        { from: 'me', text: 'Tempting. Send me the route when you have it.', createdAt: hoursAgo(47.2) }
      ]
    }
  ];

  window.Art = { art: art, avatar: avatar };
  window.Seed = {
    users: users,
    posts: posts,
    stories: stories,
    notifications: notifications,
    chats: chats
  };
})();
