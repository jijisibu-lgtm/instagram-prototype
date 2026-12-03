/* =========================================================
   Instagram — prototype application
   Vanilla JS, no framework, no build step.
   Data is persisted in localStorage until Supabase is wired.
   ========================================================= */

(function () {
  'use strict';

  const STORAGE_KEY = 'instagram.prototype.v1';
  const VERSION = 1;
  const TAGS = ['All', 'Design', 'Travel', 'Food', 'Outdoors', 'Tech'];

  const view = document.getElementById('view');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-root');
  const railEl = document.getElementById('rail');

  const state = loadState();

  let searchQuery = '';
  let exploreTag = 'All';
  let profileTab = 'posts';
  let profileHandle = null;
  let openPostId = null;
  let storyIndex = null;
  let storyTimer = null;
  let createPreview = null;
  let createFile = null;
  let lastTapAt = 0;
  let lastTapEl = null;
  let storageWarned = false;

  /* =======================================================
     State
     ======================================================= */

  function freshState() {
    const prefersLight =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;

    return {
      version: VERSION,
      auth: true,
      currentUser: 'alex.rivera',
      theme: prefersLight ? 'light' : 'dark',
      users: JSON.parse(JSON.stringify(Seed.users)),
      posts: JSON.parse(JSON.stringify(Seed.posts)),
      stories: JSON.parse(JSON.stringify(Seed.stories)),
      notifications: JSON.parse(JSON.stringify(Seed.notifications)),
      chats: JSON.parse(JSON.stringify(Seed.chats)),
      saved: [],
      liked: [],
      following: ['maya.codes', 'theo.frames', 'sana.eats'],
      accounts: {}
    };
  }

  function loadState() {
    const fallback = freshState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== VERSION) return fallback;
      return Object.assign(fallback, parsed);
    } catch (err) {
      console.warn('Could not read saved state.', err);
      return fallback;
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageWarned = false;
    } catch (err) {
      if (!storageWarned) {
        storageWarned = true;
        toast('Local storage is full — changes stay for this session.');
      }
    }
  }

  /* =======================================================
     Helpers
     ======================================================= */

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function userByHandle(handle) {
    return state.users.find(function (user) { return user.handle === handle; }) || null;
  }

  function me() {
    return userByHandle(state.currentUser) || state.users[0];
  }

  function getPost(id) {
    return state.posts.find(function (post) { return post.id === id; }) || null;
  }

  function isFollowing(handle) {
    return state.following.indexOf(handle) >= 0;
  }

  function fmtCount(value) {
    const n = Number(value) || 0;
    if (n >= 1000000) {
      return (n / 1000000).toFixed(n >= 10000000 ? 0 : 1).replace(/\.0$/, '') + 'M';
    }
    if (n >= 1000) {
      return (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K';
    }
    return String(n);
  }

  function timeAgo(timestamp) {
    const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + 'm ago';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + 'h ago';
    const days = Math.floor(hours / 24);
    if (days < 7) return days + 'd ago';
    const weeks = Math.floor(days / 7);
    if (weeks < 5) return weeks + 'w ago';
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric'
    });
  }

  function clock(timestamp) {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function formatCaption(text) {
    return esc(text).replace(/(^|\s)(#[\w-]+)/g, function (match, prefix, tag) {
      return prefix + '<span class="tag">' + tag + '</span>';
    });
  }

  function verifiedIcon() {
    return '<svg class="verified" viewBox="0 0 24 24" role="img" aria-label="Verified"><use href="#i-verified" /></svg>';
  }

  function avatarImg(user, size) {
    if (!user) return '';
    const px = size || 40;
    return (
      '<img class="avatar" src="' + Art.avatar(user.name, user.avatarSeed) + '" ' +
      'width="' + px + '" height="' + px + '" ' +
      'style="width:' + px + 'px;height:' + px + 'px" ' +
      'alt="' + esc(user.name) + '" loading="lazy" />'
    );
  }

  function chatLastAt(chat) {
    const last = chat.messages[chat.messages.length - 1];
    return last ? last.createdAt : 0;
  }

  function go(hash) {
    if (location.hash === hash) {
      renderRoute(false);
    } else {
      location.hash = hash;
    }
  }

  function toast(message) {
    if (!toastRoot) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML =
      '<svg class="icon" aria-hidden="true"><use href="#i-check" /></svg><span>' + esc(message) + '</span>';
    toastRoot.appendChild(el);
    window.setTimeout(function () {
      el.classList.add('is-leaving');
      window.setTimeout(function () { el.remove(); }, 220);
    }, 2600);
  }

  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(
          function () { resolve(true); },
          function () { resolve(fallbackCopy(text)); }
        );
        return;
      }
      resolve(fallbackCopy(text));
    });
  }

  function fallbackCopy(text) {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  function websiteHref(site) {
    const value = String(site || '').trim();
    if (!value) return '#';
    return /^https?:\/\//i.test(value) ? value : 'https://' + value;
  }

  /* =======================================================
     Theme + chrome
     ======================================================= */

  function applyTheme(theme) {
    const value = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', value);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', value === 'dark' ? '#0a0b0f' : '#f6f6f9');
  }

  function setTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    applyTheme(state.theme);
    save();
    renderChrome();
  }

  function setBadge(name, count) {
    document.querySelectorAll('[data-badge="' + name + '"]').forEach(function (el) {
      const isDot = el.classList.contains('dot');
      el.hidden = count <= 0;
      if (!isDot) el.textContent = count > 9 ? '9+' : String(count);
    });
  }

  function renderChrome() {
    const user = me();

    document
      .querySelectorAll('[data-bind="nav-avatar"], [data-bind="chip-avatar"], [data-bind="bottom-avatar"]')
      .forEach(function (img) {
        img.src = Art.avatar(user.name, user.avatarSeed);
        img.alt = user.name;
      });

    const chipName = document.querySelector('[data-bind="chip-name"]');
    if (chipName) chipName.textContent = user.name;

    const chipHandle = document.querySelector('[data-bind="chip-handle"]');
    if (chipHandle) chipHandle.textContent = '@' + user.handle;

    const unreadMessages = state.chats.reduce(function (sum, chat) {
      return sum + (chat.unread || 0);
    }, 0);
    const unreadNotifications = state.notifications.filter(function (n) {
      return !n.read;
    }).length;

    setBadge('messages', unreadMessages);
    setBadge('notifications', unreadNotifications);

    const route = currentRoute();
    const activeMap = {
      home: 'home',
      explore: 'explore',
      messages: 'messages',
      notifications: 'notifications',
      profile: 'profile',
      u: 'profile'
    };
    const active = activeMap[route.path] || '';

    document.querySelectorAll('.nav-item[data-nav], .bottom-item[data-nav]').forEach(function (el) {
      el.classList.toggle('active', el.dataset.nav === active);
    });

    const themeIcon = document.querySelector('[data-bind="theme-icon"]');
    if (themeIcon) themeIcon.setAttribute('href', state.theme === 'dark' ? '#i-sun' : '#i-moon');

    const themeLabel = document.querySelector('[data-bind="theme-label"]');
    if (themeLabel) themeLabel.textContent = state.theme === 'dark' ? 'Light mode' : 'Dark mode';
  }

  function renderRail() {
    if (!state.auth) {
      railEl.innerHTML = '';
      return;
    }

    const user = me();
    const suggestions = state.users
      .filter(function (candidate) {
        return candidate.handle !== user.handle && !isFollowing(candidate.handle);
      })
      .slice(0, 4);

    railEl.innerHTML =
      '<div class="rail-user">' +
        avatarImg(user, 56) +
        '<span class="grow"><strong>' + esc(user.handle) + '</strong><small>' + esc(user.name) + '</small></span>' +
        '<a class="link" href="#/profile">View</a>' +
      '</div>' +
      '<div class="rail-title"><span>Suggested for you</span><span>See all</span></div>' +
      (suggestions.length
        ? suggestions.map(suggestionRow).join('')
        : '<p class="muted small">You are following everyone in this demo.</p>') +
      '<div class="rail-card">' +
        '<h3>Prototype build</h3>' +
        '<p>Static HTML, CSS and JavaScript. <span class="grad-text">Supabase</span> and ' +
        '<span class="grad-text">Vercel</span> hooks are ready — see HANDOFF.md.</p>' +
      '</div>' +
      '<div class="footer-links">' +
        '<a href="#" data-action="footer">About</a>' +
        '<a href="#" data-action="footer">Help</a>' +
        '<a href="#" data-action="footer">Press</a>' +
        '<a href="#" data-action="footer">API</a>' +
        '<a href="#" data-action="footer">Jobs</a>' +
        '<a href="#" data-action="footer">Privacy</a>' +
        '<a href="#" data-action="footer">Terms</a>' +
        '<a href="#" data-action="footer">Locations</a>' +
        '<span>© 2026 Instagram prototype</span>' +
      '</div>';
  }

  function suggestionRow(user) {
    return (
      '<div class="suggest">' +
        '<a href="#/u/' + esc(user.handle) + '">' + avatarImg(user, 44) + '</a>' +
        '<span class="grow"><strong>' + esc(user.handle) + '</strong><small>' + esc(user.name) + '</small></span>' +
        '<button class="btn btn-sm btn-primary" data-action="follow" data-user="' + esc(user.handle) + '">Follow</button>' +
      '</div>'
    );
  }

  /* =======================================================
     Router
     ======================================================= */

  function currentRoute() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const parts = raw.split('/');
    return {
      path: parts[0] || 'home',
      param: parts.slice(1).join('/') || null
    };
  }

  function router() {
    closeModal({ refresh: false });
    renderRoute(true);
  }

  function renderRoute(scrollTop) {
    const route = currentRoute();
    const isAuth = !state.auth || route.path === 'auth';
    view.classList.toggle('is-auth', isAuth);

    if (!state.auth) {
      renderAuth();
      railEl.innerHTML = '';
      renderChrome();
      if (scrollTop) window.scrollTo(0, 0);
      return;
    }

    switch (route.path) {
      case 'home':
        renderHome();
        break;
      case 'explore':
        renderExplore();
        break;
      case 'messages':
        renderMessages(route.param);
        break;
      case 'notifications':
        renderNotifications();
        break;
      case 'profile':
        profileTab = route.param === 'saved' ? 'saved' : 'posts';
        renderProfile(me().handle);
        break;
      case 'u':
        renderProfile(route.param);
        break;
      case 'auth':
        renderAuth();
        break;
      default:
        renderHome();
        break;
    }

    renderChrome();
    renderRail();
    if (scrollTop) window.scrollTo(0, 0);
  }

  /* =======================================================
     Home / feed
     ======================================================= */

  function renderHome() {
    const posts = state.posts.slice().sort(function (a, b) {
      return b.createdAt - a.createdAt;
    });

    view.innerHTML =
      renderStories() +
      '<section class="feed" aria-label="Feed">' +
        posts.map(postCard).join('') +
      '</section>' +
      '<div class="feed-end">' +
        '<span class="dot"></span>' +
        '<span>You’re all caught up</span>' +
        '<span class="small">Built with HTML, CSS &amp; JavaScript — ready for Supabase.</span>' +
      '</div>';
  }

  function renderStories() {
    const user = me();
    const myStory = state.stories.find(function (story) { return story.user === user.handle; });

    const mine =
      '<button class="story" type="button" data-action="open-create" aria-label="Add to your story">' +
        '<span class="story-ring' + (myStory && myStory.seen ? ' is-seen' : '') + '">' +
          avatarImg(user, 62) +
          '<span class="story-add"><svg class="icon" aria-hidden="true"><use href="#i-plus" /></svg></span>' +
        '</span>' +
        '<span class="story-name">Your story</span>' +
      '</button>';

    const others = state.stories
      .filter(function (story) { return story.user !== user.handle; })
      .map(function (story) {
        const author = userByHandle(story.user);
        if (!author) return '';
        return (
          '<button class="story" type="button" data-action="open-story" data-user="' + esc(author.handle) + '" ' +
            'aria-label="Open ' + esc(author.name) + '’s story">' +
            '<span class="story-ring' + (story.seen ? ' is-seen' : '') + '">' + avatarImg(author, 62) + '</span>' +
            '<span class="story-name">' + esc(author.name.split(' ')[0]) + '</span>' +
          '</button>'
        );
      })
      .join('');

    return '<section class="stories" aria-label="Stories">' + mine + others + '</section>';
  }

  function postCard(post) {
    const author = userByHandle(post.author) || me();
    const liked = state.liked.indexOf(post.id) >= 0;
    const saved = state.saved.indexOf(post.id) >= 0;
    const totalComments = post.comments.length + (post.extraComments || 0);
    const preview = post.comments.slice(-2);
    const image = post.image || Art.art(post.seed, post.ratio || '4/5');
    const ratioClass = 'ratio-' + String(post.ratio || '4/5').replace('/', '-');

    const commentsHtml = totalComments > 0
      ? '<div class="post-comments">' +
          (totalComments > preview.length
            ? '<button class="view-comments" type="button" data-action="open-post" data-id="' + post.id + '">' +
                'View all ' + fmtCount(totalComments) + ' comments</button>'
            : '') +
          preview.map(function (comment) {
            return '<p class="post-comment"><a class="handle" href="#/u/' + esc(comment.user) + '">' +
              esc(comment.user) + '</a>' + esc(comment.text) + '</p>';
          }).join('') +
        '</div>'
      : '';

    return (
      '<article class="post" data-post="' + post.id + '">' +
        '<header class="post-head">' +
          '<a href="#/u/' + esc(author.handle) + '" aria-label="' + esc(author.name) + '">' + avatarImg(author, 40) + '</a>' +
          '<div class="post-user">' +
            '<strong><a href="#/u/' + esc(author.handle) + '">' + esc(author.name) + '</a>' +
              (author.verified ? verifiedIcon() : '') + '</strong>' +
            '<small>' + esc(post.location || author.location || '') + '</small>' +
          '</div>' +
          '<button class="icon-btn" type="button" data-action="post-menu" data-id="' + post.id + '" aria-label="More options">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-more" /></svg>' +
          '</button>' +
        '</header>' +
        '<div class="post-media ' + ratioClass + '" data-post="' + post.id + '">' +
          '<img src="' + image + '" alt="' + esc((post.caption || 'Post').slice(0, 90)) + '" loading="lazy" />' +
        '</div>' +
        '<div class="post-actions">' +
          '<button class="post-action' + (liked ? ' liked' : '') + '" type="button" data-action="like" data-id="' + post.id + '" ' +
            'aria-pressed="' + liked + '" aria-label="' + (liked ? 'Unlike' : 'Like') + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-heart" /></svg>' +
          '</button>' +
          '<button class="post-action" type="button" data-action="open-post" data-id="' + post.id + '" aria-label="Comments">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-comment" /></svg>' +
          '</button>' +
          '<button class="post-action" type="button" data-action="share" data-id="' + post.id + '" aria-label="Share">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-share" /></svg>' +
          '</button>' +
          '<button class="post-action' + (saved ? ' saved' : '') + '" type="button" data-action="save" data-id="' + post.id + '" ' +
            'aria-label="' + (saved ? 'Remove from saved' : 'Save') + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-bookmark" /></svg>' +
          '</button>' +
        '</div>' +
        '<div class="post-body">' +
          '<div class="post-likes">' + fmtCount(post.likes) + ' likes</div>' +
          '<p class="post-caption"><a class="handle" href="#/u/' + esc(author.handle) + '">' +
            esc(author.handle) + '</a> ' + formatCaption(post.caption) + '</p>' +
          commentsHtml +
          '<time class="post-time" datetime="' + new Date(post.createdAt).toISOString() + '">' +
            timeAgo(post.createdAt) + '</time>' +
        '</div>' +
      '</article>'
    );
  }

  /* =======================================================
     Explore
     ======================================================= */

  function renderExplore() {
    view.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Explore</h1><p>Find people, posts and tags.</p></div>' +
      '</div>' +
      '<div class="search-wrap">' +
        '<div class="search-field">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-search" /></svg>' +
          '<input id="search-input" type="search" placeholder="Search people, captions, tags" ' +
            'value="' + esc(searchQuery) + '" aria-label="Search" autocomplete="off" />' +
        '</div>' +
      '</div>' +
      '<div class="chips" id="tag-chips">' +
        TAGS.map(function (tag) {
          return '<button class="chip' + (tag === exploreTag ? ' active' : '') + '" type="button" ' +
            'data-action="chip" data-tag="' + esc(tag) + '">' + esc(tag) + '</button>';
        }).join('') +
      '</div>' +
      '<div id="explore-body">' + exploreBody() + '</div>';
  }

  function exploreBody() {
    const query = searchQuery.trim().toLowerCase();

    const people = query
      ? state.users
          .filter(function (user) {
            return (user.name + ' ' + user.handle + ' ' + user.bio).toLowerCase().indexOf(query) >= 0;
          })
          .slice(0, 4)
      : [];

    let posts = state.posts.slice();

    if (exploreTag !== 'All') {
      posts = posts.filter(function (post) { return post.tag === exploreTag; });
    }

    if (query) {
      posts = posts.filter(function (post) {
        const author = userByHandle(post.author);
        const haystack = (
          post.caption + ' ' + post.tag + ' ' +
          (author ? author.name + ' ' + author.handle : '')
        ).toLowerCase();
        return haystack.indexOf(query) >= 0;
      });
    }

    posts.sort(function (a, b) { return b.createdAt - a.createdAt; });

    const peopleHtml = people.length
      ? '<div class="people"><h2>People</h2><div class="people-list">' +
          people.map(personRow).join('') +
        '</div></div>'
      : '';

    const grid = posts.length
      ? '<div class="explore-grid">' + posts.map(exploreTile).join('') + '</div>'
      : '<div class="search-empty">' +
          (query
            ? 'No results for “' + esc(searchQuery.trim()) + '”.'
            : 'No posts in this category yet.') +
        '</div>';

    return peopleHtml + grid;
  }

  function personRow(user) {
    const following = isFollowing(user.handle);
    return (
      '<div class="person">' +
        '<a href="#/u/' + esc(user.handle) + '">' + avatarImg(user, 44) + '</a>' +
        '<span class="grow"><strong>' + esc(user.name) + '</strong>' +
          '<small>@' + esc(user.handle) + ' · ' + fmtCount(user.followers) + ' followers</small></span>' +
        '<button class="btn btn-sm ' + (following ? 'btn-soft' : 'btn-primary') + '" type="button" ' +
          'data-action="follow" data-user="' + esc(user.handle) + '">' +
          (following ? 'Following' : 'Follow') +
        '</button>' +
      '</div>'
    );
  }

  function exploreTile(post) {
    const author = userByHandle(post.author);
    return (
      '<button class="tile" type="button" data-action="open-post" data-id="' + post.id + '" ' +
        'aria-label="Open post by ' + esc(author ? author.name : 'unknown') + '">' +
        '<img src="' + (post.image || Art.art(post.seed, '1/1')) + '" alt="" loading="lazy" />' +
        '<span class="tile-overlay">' +
          '<span><svg class="icon" aria-hidden="true"><use href="#i-heart" /></svg>' + fmtCount(post.likes) + '</span>' +
          '<span><svg class="icon" aria-hidden="true"><use href="#i-comment" /></svg>' +
            fmtCount(post.comments.length + (post.extraComments || 0)) + '</span>' +
        '</span>' +
      '</button>'
    );
  }

  function updateChips() {
    document.querySelectorAll('[data-action="chip"]').forEach(function (chip) {
      chip.classList.toggle('active', chip.dataset.tag === exploreTag);
    });
  }

  /* =======================================================
     Profile
     ======================================================= */

  function renderProfile(handle) {
    const user = userByHandle(handle) || me();
    const isMe = user.handle === me().handle;
    const following = isFollowing(user.handle);
    const allPosts = state.posts
      .filter(function (post) { return post.author === user.handle; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
    const savedPosts = state.posts.filter(function (post) {
      return state.saved.indexOf(post.id) >= 0;
    });
    const tab = isMe ? profileTab : 'posts';
    const shown = tab === 'saved' ? savedPosts : allPosts;

    profileHandle = user.handle;

    const actions = isMe
      ? '<button class="btn btn-sm" type="button" data-action="edit-profile">Edit profile</button>' +
        '<button class="btn btn-sm btn-soft" type="button" data-action="share-profile">Share profile</button>'
      : '<button class="btn btn-sm ' + (following ? 'btn-soft' : 'btn-primary') + '" type="button" ' +
          'data-action="follow" data-user="' + esc(user.handle) + '">' + (following ? 'Following' : 'Follow') + '</button>' +
        '<button class="btn btn-sm btn-soft" type="button" data-action="message-user" data-user="' + esc(user.handle) + '">Message</button>';

    const highlights = [
      { label: 'Design', seed: user.handle + '-design' },
      { label: 'Travel', seed: user.handle + '-travel' },
      { label: 'Studio', seed: user.handle + '-studio' },
      { label: 'Process', seed: user.handle + '-process' }
    ];

    const grid = shown.length
      ? shown.map(function (post) {
          return (
            '<button class="tile" type="button" data-action="open-post" data-id="' + post.id + '" ' +
              'aria-label="Open post">' +
              '<img src="' + (post.image || Art.art(post.seed, '1/1')) + '" alt="" loading="lazy" />' +
              '<span class="tile-overlay">' +
                '<span><svg class="icon" aria-hidden="true"><use href="#i-heart" /></svg>' + fmtCount(post.likes) + '</span>' +
                '<span><svg class="icon" aria-hidden="true"><use href="#i-comment" /></svg>' +
                  fmtCount(post.comments.length + (post.extraComments || 0)) + '</span>' +
              '</span>' +
            '</button>'
          );
        }).join('')
      : '<div class="empty profile-empty">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-camera" /></svg>' +
          '<strong>' + (tab === 'saved' ? 'No saved posts yet' : 'No posts yet') + '</strong>' +
          '<span>' + (tab === 'saved' ? 'Tap the bookmark on a post to save it here.' : 'When this account shares photos, they will appear here.') + '</span>' +
        '</div>';

    view.innerHTML =
      '<div class="profile">' +
        '<header class="profile-head">' +
          '<div class="profile-avatar-wrap">' +
            '<div class="profile-avatar-ring">' +
              '<img class="profile-avatar" src="' + Art.avatar(user.name, user.avatarSeed) + '" alt="' + esc(user.name) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="profile-info">' +
            '<div class="profile-title">' +
              '<h1>' + esc(user.name) + '</h1>' +
              (user.verified ? verifiedIcon() : '') +
              actions +
            '</div>' +
            '<div class="profile-stats">' +
              '<span class="stat"><b>' + allPosts.length + '</b> ' + (allPosts.length === 1 ? 'post' : 'posts') + '</span>' +
              '<span class="stat"><b data-stat="followers">' + fmtCount(user.followers) + '</b> followers</span>' +
              '<span class="stat"><b>' + fmtCount(user.following) + '</b> following</span>' +
            '</div>' +
            '<div class="profile-bio">' +
              '<span class="name">' + esc(user.name) + '</span><br>' + esc(user.bio) +
              (user.website
                ? '<br><a href="' + esc(websiteHref(user.website)) + '" target="_blank" rel="noopener noreferrer">' +
                    esc(user.website) + '</a>'
                : '') +
            '</div>' +
            '<div class="profile-meta">' +
              (user.location
                ? '<span><svg class="icon" aria-hidden="true"><use href="#i-location" /></svg>' + esc(user.location) + '</span>'
                : '') +
              '<span><svg class="icon" aria-hidden="true"><use href="#i-check" /></svg>Prototype account</span>' +
            '</div>' +
          '</div>' +
        '</header>' +
        '<div class="highlights">' +
          highlights.map(function (item) {
            return '<button class="highlight" type="button" data-action="highlight">' +
              '<span class="highlight-ring"><img src="' + Art.art(item.seed, '1/1') + '" alt="" /></span>' +
              '<span>' + item.label + '</span>' +
            '</button>';
          }).join('') +
        '</div>' +
        '<div class="tabs">' +
          '<button class="tab' + (tab === 'posts' ? ' active' : '') + '" type="button" data-action="profile-tab" data-tab="posts">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-grid" /></svg>Posts' +
          '</button>' +
          (isMe
            ? '<button class="tab' + (tab === 'saved' ? ' active' : '') + '" type="button" data-action="profile-tab" data-tab="saved">' +
                '<svg class="icon" aria-hidden="true"><use href="#i-bookmark" /></svg>Saved' +
              '</button>'
            : '') +
        '</div>' +
        '<div class="profile-grid">' + grid + '</div>' +
      '</div>';
  }

  /* =======================================================
     Notifications
     ======================================================= */

  function renderNotifications() {
    const items = state.notifications.slice().sort(function (a, b) {
      return b.createdAt - a.createdAt;
    });

    view.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Notifications</h1><p>Likes, comments and new followers.</p></div>' +
        '<button class="btn btn-sm" type="button" data-action="mark-read">Mark all as read</button>' +
      '</div>' +
      '<div class="notif-list">' +
        (items.length
          ? items.map(notifRow).join('')
          : '<div class="empty"><strong>No notifications yet</strong><span>Likes, comments and follows will show up here.</span></div>') +
      '</div>';
  }

  function notifRow(notification) {
    const actor = userByHandle(notification.actor);
    const post = notification.postId ? getPost(notification.postId) : null;
    const isFollow = notification.type === 'follow';

    return (
      '<button class="notif' + (notification.read ? '' : ' is-unread') + '" type="button" ' +
        'data-action="notif-open" data-id="' + notification.id + '">' +
        '<span class="notif-avatar">' +
          avatarImg(actor, 44) +
          '<span class="notif-type' + (isFollow ? ' is-follow' : '') + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#' + (isFollow ? 'i-user' : 'i-heart') + '" /></svg>' +
          '</span>' +
        '</span>' +
        '<span class="notif-body">' + notifText(notification) +
          '<time>' + timeAgo(notification.createdAt) + '</time>' +
        '</span>' +
        (post
          ? '<img class="notif-thumb" src="' + (post.image || Art.art(post.seed, '1/1')) + '" alt="" />'
          : (notification.read ? '' : '<span class="unread-dot"></span>')) +
      '</button>'
    );
  }

  function notifText(notification) {
    const actor = userByHandle(notification.actor);
    const name = '<strong>' + esc(actor ? actor.name : notification.actor) + '</strong>';

    switch (notification.type) {
      case 'like':
        return name + ' liked your post.';
      case 'comment':
        return name + ' commented: <span class="muted">“' + esc(notification.text || '') + '”</span>';
      case 'follow':
        return name + ' started following you.';
      case 'mention':
        return name + ' mentioned you in a story.';
      default:
        return name + ' interacted with your post.';
    }
  }

  function markAllRead() {
    state.notifications.forEach(function (notification) { notification.read = true; });
    save();
    renderNotifications();
    renderChrome();
    toast('All caught up');
  }

  function openNotification(id) {
    const notification = state.notifications.find(function (n) { return n.id === id; });
    if (!notification) return;

    notification.read = true;
    save();
    renderChrome();

    if (notification.postId) {
      openPostModal(notification.postId);
    } else if (notification.actor) {
      go('#/u/' + notification.actor);
    }
  }

  /* =======================================================
     Messages
     ======================================================= */

  function renderMessages(chatId) {
    const chats = state.chats.slice().sort(function (a, b) {
      return chatLastAt(b) - chatLastAt(a);
    });
    const active = chatId
      ? chats.find(function (chat) { return chat.id === chatId; })
      : null;
    const mobile = window.matchMedia('(max-width: 900px)').matches;

    if (active && active.unread) {
      active.unread = 0;
      save();
      renderChrome();
    }

    view.innerHTML =
      '<div class="messages' + (active ? ' is-thread' : '') + '">' +
        '<section class="chat-list" aria-label="Conversations">' +
          '<div class="chat-list-head">' +
            '<h1>Messages</h1>' +
            '<button class="icon-btn" type="button" data-action="new-message" aria-label="New message">' +
              '<svg class="icon" aria-hidden="true"><use href="#i-create" /></svg>' +
            '</button>' +
          '</div>' +
          '<div class="chat-scroll">' +
            (chats.length
              ? chats.map(function (chat) { return chatItem(chat, active ? active.id : null); }).join('')
              : '<div class="empty"><strong>No messages yet</strong><span>Start a conversation from someone’s profile.</span></div>') +
          '</div>' +
        '</section>' +
        (active ? thread(active) : (mobile ? '' : threadPlaceholder())) +
      '</div>';

    if (active) scrollThread();
  }

  function chatItem(chat, activeId) {
    const user = userByHandle(chat.user);
    if (!user) return '';
    const last = chat.messages[chat.messages.length - 1];
    const preview = last
      ? (last.from === 'me' ? 'You: ' : '') + last.text
      : 'Start a conversation';

    return (
      '<a class="chat-item' + (chat.id === activeId ? ' active' : '') + '" href="#/messages/' + esc(chat.id) + '">' +
        avatarImg(user, 44) +
        '<span class="grow"><strong>' + esc(user.name) + '</strong><small>' + esc(preview) + '</small></span>' +
        '<span class="chat-time">' + (last ? clock(last.createdAt) : '') + '</span>' +
        (chat.unread ? '<span class="chat-unread">' + chat.unread + '</span>' : '') +
      '</a>'
    );
  }

  function thread(chat) {
    const user = userByHandle(chat.user);
    if (!user) return '';

    return (
      '<section class="thread" aria-label="Conversation with ' + esc(user.name) + '">' +
        '<header class="thread-head">' +
          '<a class="icon-btn" href="#/messages" data-action="chat-back" aria-label="Back to messages">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-back" /></svg>' +
          '</a>' +
          avatarImg(user, 36) +
          '<span class="grow"><strong>' + esc(user.name) + '</strong><small>Active recently</small></span>' +
          '<button class="icon-btn" type="button" data-action="message-info" aria-label="Conversation details">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-more" /></svg>' +
          '</button>' +
        '</header>' +
        '<div class="bubbles" id="bubbles">' +
          (chat.messages.length
            ? chat.messages.map(messageBubble).join('')
            : '<div class="thread-empty">' +
                '<svg class="icon" aria-hidden="true"><use href="#i-send" /></svg>' +
                '<strong>Say hello</strong>' +
                '<p class="muted small">No messages yet — start the conversation.</p>' +
              '</div>') +
        '</div>' +
        '<form class="composer" data-form="message" data-chat="' + esc(chat.id) + '">' +
          '<textarea name="message" rows="1" maxlength="1000" placeholder="Message…" aria-label="Message" required></textarea>' +
          '<button class="icon-btn" type="submit" aria-label="Send message">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-send" /></svg>' +
          '</button>' +
        '</form>' +
      '</section>'
    );
  }

  function threadPlaceholder() {
    return (
      '<section class="thread">' +
        '<div class="thread-empty">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-send" /></svg>' +
          '<strong>Your messages</strong>' +
          '<p class="muted small">Pick a conversation to start chatting.</p>' +
        '</div>' +
      '</section>'
    );
  }

  function messageBubble(message) {
    return (
      '<div class="bubble' + (message.from === 'me' ? ' me' : '') + '">' +
        esc(message.text) +
        '<time>' + clock(message.createdAt) + '</time>' +
      '</div>'
    );
  }

  function scrollThread() {
    const bubbles = document.getElementById('bubbles');
    if (bubbles) bubbles.scrollTop = bubbles.scrollHeight;
  }

  function openChatWith(handle) {
    if (!userByHandle(handle) || handle === me().handle) return;

    let chat = state.chats.find(function (item) { return item.id === handle; });
    if (!chat) {
      chat = { id: handle, user: handle, unread: 0, messages: [] };
      state.chats.push(chat);
      save();
    }

    closeModal({ refresh: false });
    const target = '#/messages/' + handle;
    if (location.hash === target) {
      renderMessages(handle);
    } else {
      location.hash = target;
    }
  }

  function openNewMessageSheet() {
    const people = state.users.filter(function (user) { return user.handle !== me().handle; });

    modalRoot.innerHTML =
      '<div class="modal-backdrop" data-action="close-modal">' +
        '<div class="sheet" role="dialog" aria-label="New message">' +
          '<div class="modal-head"><h2>New message</h2>' +
            '<button class="icon-btn" type="button" data-action="close-modal" aria-label="Close">' +
              '<svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>' +
            '</button>' +
          '</div>' +
          '<div style="max-height:60vh;overflow:auto">' +
            people.map(function (user) {
              return '<button class="sheet-row" type="button" data-action="start-chat" data-user="' + esc(user.handle) + '">' +
                avatarImg(user, 40) +
                '<span class="grow"><strong>' + esc(user.name) + '</strong><br>' +
                  '<small class="muted">@' + esc(user.handle) + '</small></span>' +
              '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.classList.add('modal-open');
  }

  /* =======================================================
     Modals
     ======================================================= */

  function closeModal(options) {
    const opts = options || {};
    window.clearTimeout(storyTimer);
    storyTimer = null;
    storyIndex = null;

    const hadPost = openPostId;
    openPostId = null;

    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');

    if (hadPost && opts.refresh !== false) {
      renderRoute(false);
    }
  }

  function openPostModal(postId) {
    const post = getPost(postId);
    if (!post) return;

    const author = userByHandle(post.author) || me();
    const total = post.comments.length + (post.extraComments || 0);
    openPostId = post.id;

    modalRoot.innerHTML =
      '<div class="modal-backdrop" data-action="close-modal">' +
        '<div class="modal comments-modal" role="dialog" aria-modal="true" aria-labelledby="comments-title">' +
          '<div class="modal-head">' +
            '<h2 id="comments-title">Comments <span class="muted small">' + fmtCount(total) + '</span></h2>' +
            '<button class="icon-btn" type="button" data-action="close-modal" aria-label="Close">' +
              '<svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>' +
            '</button>' +
          '</div>' +
          '<div class="comments-summary">' +
            '<img class="thumb" src="' + (post.image || Art.art(post.seed, '1/1')) + '" alt="" />' +
            '<div class="grow">' +
              '<strong>' + esc(author.name) + '</strong>' +
              '<p>' + formatCaption(post.caption) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="comments-list">' +
            (post.comments.length
              ? post.comments.map(commentRow).join('')
              : '<div class="empty" style="padding:28px 8px"><strong>No comments yet</strong><span>Start the conversation.</span></div>') +
          '</div>' +
          '<form class="comment-form" data-form="comment" data-id="' + post.id + '">' +
            avatarImg(me(), 32) +
            '<input name="comment" type="text" maxlength="300" placeholder="Add a comment…" autocomplete="off" required aria-label="Add a comment" />' +
            '<button type="submit">Post</button>' +
          '</form>' +
        '</div>' +
      '</div>';

    document.body.classList.add('modal-open');
  }

  function commentRow(comment) {
    const user = userByHandle(comment.user);
    return (
      '<div class="comment">' +
        avatarImg(user, 32) +
        '<div class="grow">' +
          '<strong>' + esc(comment.user) + '</strong>' +
          '<p>' + esc(comment.text) + '</p>' +
          '<time>' + timeAgo(comment.createdAt) + '</time>' +
        '</div>' +
      '</div>'
    );
  }

  function openCreateModal() {
    createPreview = null;
    createFile = null;

    modalRoot.innerHTML =
      '<div class="modal-backdrop" data-action="close-modal">' +
        '<div class="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="create-title">' +
          '<div class="modal-head">' +
            '<h2 id="create-title">New post</h2>' +
            '<button class="icon-btn" type="button" data-action="close-modal" aria-label="Close">' +
              '<svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>' +
            '</button>' +
          '</div>' +
          '<form data-form="create">' +
            '<div class="modal-body">' +
              '<label class="dropzone" id="dropzone" for="create-file">' +
                '<svg class="icon" aria-hidden="true"><use href="#i-image" /></svg>' +
                '<span><strong>Select a photo</strong><small>Drag &amp; drop or click to browse · JPG, PNG, WebP</small></span>' +
              '</label>' +
              '<input type="file" id="create-file" accept="image/*" hidden />' +
              '<div class="create-hint">' +
                '<svg class="icon" style="width:16px;height:16px;flex:none" aria-hidden="true"><use href="#i-check" /></svg>' +
                '<span>Images upload to Supabase Storage when configured; otherwise they stay in this browser.</span>' +
              '</div>' +
              '<div class="field">' +
                '<label for="caption">Caption</label>' +
                '<textarea id="caption" name="caption" maxlength="500" placeholder="Write a caption…"></textarea>' +
              '</div>' +
              '<div class="field">' +
                '<label for="location">Location</label>' +
                '<input id="location" name="location" maxlength="80" placeholder="Add a location" />' +
              '</div>' +
            '</div>' +
            '<div class="modal-foot">' +
              '<button class="btn btn-primary btn-block" type="submit">Share post</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>';

    document.body.classList.add('modal-open');

    const input = document.getElementById('create-file');
    const dropzone = document.getElementById('dropzone');

    if (input) {
      input.addEventListener('change', function () {
        handleFile(input.files && input.files[0]);
      });
    }

    if (dropzone) {
      ['dragenter', 'dragover'].forEach(function (name) {
        dropzone.addEventListener(name, function (event) {
          event.preventDefault();
          dropzone.classList.add('is-drag');
        });
      });
      ['dragleave', 'drop'].forEach(function (name) {
        dropzone.addEventListener(name, function (event) {
          event.preventDefault();
          dropzone.classList.remove('is-drag');
        });
      });
      dropzone.addEventListener('drop', function (event) {
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
        if (file) handleFile(file);
      });
    }
  }

  function handleFile(file) {
    if (!file) return;

    if (!/^image\//.test(file.type)) {
      toast('Please choose an image file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast('Keep the image under 8 MB.');
      return;
    }

    createFile = file;
    const reader = new FileReader();
    reader.onload = function () {
      createPreview = String(reader.result);
      const dropzone = document.getElementById('dropzone');
      if (dropzone) {
        dropzone.innerHTML =
          '<img src="' + createPreview + '" alt="Selected photo preview" />' +
          '<span class="preview-badge">Change photo</span>';
      }
    };
    reader.readAsDataURL(file);
  }

  function openEditProfile() {
    const user = me();

    modalRoot.innerHTML =
      '<div class="modal-backdrop" data-action="close-modal">' +
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="edit-title">' +
          '<div class="modal-head">' +
            '<h2 id="edit-title">Edit profile</h2>' +
            '<button class="icon-btn" type="button" data-action="close-modal" aria-label="Close">' +
              '<svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>' +
            '</button>' +
          '</div>' +
          '<form data-form="edit-profile">' +
            '<div class="modal-body">' +
              '<div class="field"><label for="edit-name">Name</label>' +
                '<input id="edit-name" name="name" value="' + esc(user.name) + '" maxlength="50" required /></div>' +
              '<div class="field"><label for="edit-bio">Bio</label>' +
                '<textarea id="edit-bio" name="bio" maxlength="200">' + esc(user.bio) + '</textarea></div>' +
              '<div class="field"><label for="edit-website">Website</label>' +
                '<input id="edit-website" name="website" value="' + esc(user.website || '') + '" maxlength="80" /></div>' +
              '<div class="field"><label for="edit-location">Location</label>' +
                '<input id="edit-location" name="location" value="' + esc(user.location || '') + '" maxlength="60" /></div>' +
            '</div>' +
            '<div class="modal-foot">' +
              '<button class="btn btn-primary btn-block" type="submit">Save changes</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>';

    document.body.classList.add('modal-open');
  }

  function openMenuSheet() {
    modalRoot.innerHTML =
      '<div class="modal-backdrop" data-action="close-modal">' +
        '<div class="sheet" role="dialog" aria-label="More options">' +
          '<button type="button" data-action="menu-saved">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-bookmark" /></svg>Saved</button>' +
          '<button type="button" data-action="menu-theme">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-sun" /></svg>Switch appearance</button>' +
          '<button type="button" data-action="menu-settings">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-settings" /></svg>Settings</button>' +
          '<button class="danger" type="button" data-action="logout">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-logout" /></svg>Log out</button>' +
        '</div>' +
      '</div>';

    document.body.classList.add('modal-open');
  }

  function openPostMenu(postId) {
    const post = getPost(postId);
    if (!post) return;

    const saved = state.saved.indexOf(postId) >= 0;
    const mine = post.author === me().handle;

    modalRoot.innerHTML =
      '<div class="modal-backdrop" data-action="close-modal">' +
        '<div class="sheet" role="dialog" aria-label="Post options">' +
          '<button type="button" data-action="copy-link" data-id="' + postId + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-share" /></svg>Copy link</button>' +
          '<button type="button" data-action="save" data-id="' + postId + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-bookmark" /></svg>' +
            (saved ? 'Remove from saved' : 'Save post') + '</button>' +
          '<button type="button" data-action="report-post" data-id="' + postId + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-heart" /></svg>Report</button>' +
          (mine
            ? '<button class="danger" type="button" data-action="delete-post" data-id="' + postId + '">' +
                '<svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>Delete post</button>'
            : '') +
        '</div>' +
      '</div>';

    document.body.classList.add('modal-open');
  }

  /* =======================================================
     Stories
     ======================================================= */

  function openStory(handle) {
    const index = state.stories.findIndex(function (story) { return story.user === handle; });
    if (index < 0) return;

    storyIndex = index;
    markStorySeen(handle);
    renderStory();
    document.body.classList.add('modal-open');
  }

  function renderStory() {
    window.clearTimeout(storyTimer);

    const story = state.stories[storyIndex];
    if (!story) {
      closeStory();
      return;
    }

    const user = userByHandle(story.user);
    if (!user) {
      closeStory();
      return;
    }

    modalRoot.innerHTML =
      '<div class="story-viewer" role="dialog" aria-modal="true" aria-label="Story by ' + esc(user.name) + '">' +
        '<div class="story-frame">' +
          '<img src="' + Art.art(story.seed, '4/5') + '" alt="' + esc(story.caption) + '" />' +
          '<div class="story-bars">' +
            state.stories.map(function (item, index) {
              const cls = index < storyIndex ? 'is-done' : (index === storyIndex ? 'is-active' : '');
              return '<span class="story-bar ' + cls + '"><span></span></span>';
            }).join('') +
          '</div>' +
          '<div class="story-top">' +
            avatarImg(user, 32) +
            '<div><strong>' + esc(user.name) + '</strong><br><time>' + timeAgo(story.createdAt) + '</time></div>' +
            '<button class="icon-btn" type="button" data-action="story-close" aria-label="Close story">' +
              '<svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>' +
            '</button>' +
          '</div>' +
          '<button class="story-nav prev" type="button" data-action="story-prev" aria-label="Previous story"></button>' +
          '<button class="story-nav next" type="button" data-action="story-next" aria-label="Next story"></button>' +
          '<p class="story-caption">' + esc(story.caption) + '</p>' +
        '</div>' +
      '</div>';

    storyTimer = window.setTimeout(function () { nextStory(1); }, 5000);
  }

  function nextStory(direction) {
    if (storyIndex === null) return;

    const next = storyIndex + direction;

    if (next < 0) {
      storyIndex = 0;
      renderStory();
      return;
    }
    if (next >= state.stories.length) {
      closeStory();
      return;
    }

    storyIndex = next;
    markStorySeen(state.stories[next].user);
    renderStory();
  }

  function markStorySeen(handle) {
    const story = state.stories.find(function (item) { return item.user === handle; });
    if (story && !story.seen) {
      story.seen = true;
      save();
    }
  }

  function closeStory() {
    window.clearTimeout(storyTimer);
    storyTimer = null;
    storyIndex = null;
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    renderRoute(false);
  }

  /* =======================================================
     Auth
     ======================================================= */

  function renderAuth() {
    view.innerHTML =
      '<div class="auth">' +
        '<div class="auth-art">' +
          '<a class="brand" href="#/home">' +
            '<span class="brand-mark" aria-hidden="true">' +
              '<svg viewBox="0 0 64 64">' +
                '<defs><linearGradient id="brandGradAuth" x1="0" y1="0" x2="1" y2="1">' +
                  '<stop offset="0" stop-color="#f9ce34" />' +
                  '<stop offset=".55" stop-color="#ee2a7b" />' +
                  '<stop offset="1" stop-color="#6228d7" />' +
                '</linearGradient></defs>' +
                '<rect width="64" height="64" rx="17" fill="url(#brandGradAuth)" />' +
                '<circle cx="32" cy="32" r="13.5" fill="none" stroke="#fff" stroke-width="4" />' +
                '<circle cx="46.5" cy="17.5" r="3.2" fill="#fff" />' +
              '</svg>' +
            '</span>' +
            '<span class="brand-word">Instagram</span>' +
          '</a>' +
          '<div>' +
            '<h2>See everyday moments from your circle.</h2>' +
            '<p>A responsive prototype with feed, stories, explore, messages and profiles — built with plain HTML, CSS and JavaScript.</p>' +
          '</div>' +
        '</div>' +
        '<form class="auth-form" data-form="auth">' +
          '<h1>Log in</h1>' +
          '<p>Enter your name to start. A new name creates a fresh account on this device.</p>' +
          '<div class="field"><label for="auth-name">Your name</label>' +
            '<input id="auth-name" type="text" name="name" placeholder="e.g. Jordan Lee" maxlength="50" autocomplete="name" required /></div>' +
          '<button class="btn btn-primary btn-block" type="submit">Continue</button>' +
          '<button class="btn btn-soft btn-block auth-demo" type="button" data-action="demo-login">Continue as Alex Rivera</button>' +
          '<p class="auth-alt">Prototype only — accounts, likes and comments stay on this device.</p>' +
        '</form>' +
      '</div>';
  }

  function logout() {
    state.auth = false;
    save();
    closeModal({ refresh: false });
    toast('Logged out');
    go('#/auth');
  }

  function emptyAccount() {
    return { saved: [], liked: [], following: [], chats: [], notifications: [] };
  }

  function snapshotAccount() {
    return {
      saved: state.saved.slice(),
      liked: state.liked.slice(),
      following: state.following.slice(),
      chats: JSON.parse(JSON.stringify(state.chats)),
      notifications: JSON.parse(JSON.stringify(state.notifications))
    };
  }

  function restoreAccount(bucket) {
    state.saved = (bucket.saved || []).slice();
    state.liked = (bucket.liked || []).slice();
    state.following = (bucket.following || []).slice();
    state.chats = JSON.parse(JSON.stringify(bucket.chats || []));
    state.notifications = JSON.parse(JSON.stringify(bucket.notifications || []));
  }

  function switchAccount(handle) {
    const target = userByHandle(handle);
    if (!target) return false;

    const previous = state.currentUser;
    if (previous && previous !== handle) {
      state.accounts[previous] = snapshotAccount();
    }

    if (handle !== previous) {
      if (!state.accounts[handle]) state.accounts[handle] = emptyAccount();
      restoreAccount(state.accounts[handle]);
    }

    state.currentUser = handle;
    state.auth = true;
    save();
    return true;
  }

  function firstName(name) {
    return String(name || '').trim().split(/\s+/)[0] || 'there';
  }

  function uniqueHandle(name) {
    const base =
      String(name || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 24) || 'instagram.user';

    let handle = base;
    let suffix = 1;
    while (userByHandle(handle)) {
      suffix += 1;
      handle = base + suffix;
    }
    return handle;
  }

  function loginWithName(rawName) {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim().slice(0, 50);
    if (name.length < 2) return false;

    const query = name.toLowerCase().replace(/^@/, '');
    const existing = state.users.find(function (user) {
      return user.handle === query || user.name.toLowerCase() === query;
    });

    let handle;
    if (existing) {
      handle = existing.handle;
    } else {
      handle = uniqueHandle(name);
      state.users.push({
        handle: handle,
        name: name,
        bio: 'New here — exploring the prototype.',
        location: '',
        website: '',
        followers: 0,
        following: 0,
        verified: false,
        avatarSeed: handle,
        joinedAt: Date.now()
      });
    }

    switchAccount(handle);
    closeModal({ refresh: false });
    toast(existing ? 'Welcome back, ' + firstName(existing.name) : 'Welcome, ' + firstName(name));
    go('#/home');
    return true;
  }

  function demoLogin() {
    switchAccount('alex.rivera');
    closeModal({ refresh: false });
    toast('Welcome back, Alex');
    go('#/home');
  }

  /* =======================================================
     Actions
     ======================================================= */

  function setLike(postId, liked, burst) {
    const post = getPost(postId);
    if (!post) return;

    const isLiked = state.liked.indexOf(postId) >= 0;
    if (isLiked === liked) {
      if (burst) showHeart(postId);
      return;
    }

    const index = state.liked.indexOf(postId);
    if (liked) {
      if (index < 0) state.liked.push(postId);
    } else if (index >= 0) {
      state.liked.splice(index, 1);
    }

    post.likes = Math.max(0, post.likes + (liked ? 1 : -1));
    save();

    const card = document.querySelector('.post[data-post="' + postId + '"]');
    if (card) {
      const button = card.querySelector('[data-action="like"]');
      if (button) {
        button.classList.toggle('liked', liked);
        button.setAttribute('aria-pressed', String(liked));
        button.setAttribute('aria-label', liked ? 'Unlike' : 'Like');
      }
      const count = card.querySelector('.post-likes');
      if (count) count.textContent = fmtCount(post.likes) + ' likes';
    }

    if (burst) showHeart(postId);
  }

  function toggleLike(postId) {
    const post = getPost(postId);
    if (!post) return;
    setLike(postId, state.liked.indexOf(postId) < 0, false);
  }

  function showHeart(postId) {
    const media = document.querySelector('.post[data-post="' + postId + '"] .post-media');
    if (!media) return;

    const existing = media.querySelector('.heart-pop');
    if (existing) existing.remove();

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'heart-pop');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<use href="#i-heart"></use>';
    media.appendChild(svg);

    window.setTimeout(function () { svg.remove(); }, 950);
  }

  function toggleSave(postId) {
    const index = state.saved.indexOf(postId);
    const nowSaved = index < 0;

    if (nowSaved) {
      state.saved.push(postId);
    } else {
      state.saved.splice(index, 1);
    }

    save();

    document.querySelectorAll('[data-action="save"][data-id="' + postId + '"]').forEach(function (button) {
      button.classList.toggle('saved', nowSaved);
      button.setAttribute('aria-label', nowSaved ? 'Remove from saved' : 'Save');
    });

    toast(nowSaved ? 'Saved to your collection' : 'Removed from saved');

    if (currentRoute().path === 'profile' && profileTab === 'saved') {
      renderProfile(profileHandle);
    }
  }

  function toggleFollow(handle) {
    if (!handle || handle === me().handle) return;

    const user = userByHandle(handle);
    if (!user) return;

    const index = state.following.indexOf(handle);

    if (index >= 0) {
      state.following.splice(index, 1);
      user.followers = Math.max(0, user.followers - 1);
    } else {
      state.following.push(handle);
      user.followers += 1;
    }

    save();

    const following = isFollowing(handle);
    document.querySelectorAll('[data-action="follow"][data-user="' + handle + '"]').forEach(function (button) {
      button.textContent = following ? 'Following' : 'Follow';
      button.classList.toggle('btn-soft', following);
      button.classList.toggle('btn-primary', !following);
    });

    const followerStat = document.querySelector('[data-stat="followers"]');
    if (followerStat) followerStat.textContent = fmtCount(user.followers);

    renderRail();
    renderChrome();
  }

  function sharePost(postId) {
    const post = getPost(postId);
    if (!post) return;
    const base = location.href.split('#')[0];
    copyText(base + '#/u/' + post.author).then(function (ok) {
      toast(ok ? 'Link copied' : 'Could not copy the link');
    });
  }

  function shareProfile() {
    const user = me();
    const base = location.href.split('#')[0];
    copyText(base + '#/u/' + user.handle).then(function (ok) {
      toast(ok ? 'Profile link copied' : 'Could not copy the link');
    });
  }

  function deletePost(postId) {
    const index = state.posts.findIndex(function (post) { return post.id === postId; });
    if (index < 0) return;

    state.posts.splice(index, 1);
    state.saved = state.saved.filter(function (id) { return id !== postId; });
    save();
    closeModal({ refresh: false });
    renderRoute(false);
    toast('Post deleted');
  }

  function handleCommentSubmit(form) {
    const input = form.querySelector('input[name="comment"]');
    const text = input ? input.value.trim() : '';
    if (!text) return;

    const post = getPost(form.dataset.id);
    if (!post) return;

    post.comments.push({
      user: me().handle,
      text: text,
      createdAt: Date.now()
    });

    save();
    openPostModal(post.id);
    renderRoute(false);
  }

  function handleMessageSubmit(form) {
    const field = form.querySelector('textarea[name="message"]');
    const text = field ? field.value.trim() : '';
    if (!text) return;

    const chat = state.chats.find(function (item) { return item.id === form.dataset.chat; });
    if (!chat) return;

    chat.messages.push({
      from: 'me',
      text: text,
      createdAt: Date.now()
    });
    chat.unread = 0;
    save();

    renderMessages(chat.id);
    renderChrome();
  }

  function handleCreateSubmit(form) {
    if (!createPreview) {
      toast('Add a photo to share first.');
      return;
    }

    const data = new FormData(form);
    const caption = String(data.get('caption') || '').trim();
    const location = String(data.get('location') || '').trim();
    const button = form.querySelector('button[type="submit"]');
    const original = button.textContent;

    button.disabled = true;
    button.textContent = 'Sharing…';

    const finish = function (imageUrl) {
      const post = {
        id: 'p_' + Date.now().toString(36),
        author: me().handle,
        seed: 'new-post-' + Date.now(),
        image: imageUrl,
        ratio: '4/5',
        caption: caption || 'New post',
        location: location,
        tag: 'Design',
        likes: 0,
        liked: false,
        extraComments: 0,
        createdAt: Date.now(),
        comments: []
      };

      state.posts.unshift(post);
      save();

      createPreview = null;
      createFile = null;
      closeModal({ refresh: false });
      toast('Post shared');
      go('#/home');
    };

    if (createFile && window.isSupabaseConfigured && window.isSupabaseConfigured()) {
      window
        .uploadPostImage(createFile)
        .then(function (publicUrl) { finish(publicUrl); })
        .catch(function (err) {
          console.warn('Supabase upload failed, using local preview.', err);
          toast('Upload failed — posting the local preview.');
          finish(createPreview);
        });
      return;
    }

    finish(createPreview);

    if (button) {
      button.disabled = false;
      button.textContent = original;
    }
  }

  function handleEditProfile(form) {
    const data = new FormData(form);
    const user = me();

    const name = String(data.get('name') || '').trim();
    if (name) user.name = name;
    user.bio = String(data.get('bio') || '').trim();
    user.website = String(data.get('website') || '').trim().replace(/^https?:\/\//, '');
    user.location = String(data.get('location') || '').trim();

    save();
    closeModal({ refresh: false });
    renderRoute(false);
    renderChrome();
    toast('Profile updated');
  }

  function handleAuthSubmit(form) {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();

    if (name.length < 2) {
      toast('Please enter your name');
      const input = form.querySelector('input[name="name"]');
      if (input) input.focus();
      return;
    }

    loginWithName(name);
  }

  /* =======================================================
     Events
     ======================================================= */

  function onClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    const action = target.dataset.action;

    if (action === 'close-modal') {
      if (target.classList.contains('modal-backdrop') && event.target !== target) return;
      closeModal();
      return;
    }

    if (action === 'open-create') { openCreateModal(); return; }
    if (action === 'theme-toggle') { setTheme(state.theme === 'dark' ? 'light' : 'dark'); return; }
    if (action === 'open-menu') { openMenuSheet(); return; }
    if (action === 'like') { toggleLike(target.dataset.id); return; }
    if (action === 'save') {
      if (target.closest('.sheet')) closeModal({ refresh: false });
      toggleSave(target.dataset.id);
      return;
    }
    if (action === 'share') { sharePost(target.dataset.id); return; }
    if (action === 'open-post') { openPostModal(target.dataset.id); return; }
    if (action === 'post-menu') { openPostMenu(target.dataset.id); return; }
    if (action === 'follow') { toggleFollow(target.dataset.user); return; }
    if (action === 'open-story') { openStory(target.dataset.user); return; }
    if (action === 'story-next') { nextStory(1); return; }
    if (action === 'story-prev') { nextStory(-1); return; }
    if (action === 'story-close') { closeStory(); return; }
    if (action === 'mark-read') { markAllRead(); return; }
    if (action === 'notif-open') { openNotification(target.dataset.id); return; }
    if (action === 'edit-profile') { openEditProfile(); return; }
    if (action === 'share-profile') { shareProfile(); return; }
    if (action === 'message-user') { openChatWith(target.dataset.user); return; }
    if (action === 'profile-tab') {
      profileTab = target.dataset.tab === 'saved' ? 'saved' : 'posts';
      renderProfile(profileHandle);
      return;
    }
    if (action === 'logout') { logout(); return; }
    if (action === 'demo-login') { demoLogin(); return; }
    if (action === 'chip') {
      exploreTag = target.dataset.tag || 'All';
      updateChips();
      const body = document.getElementById('explore-body');
      if (body) body.innerHTML = exploreBody();
      return;
    }
    if (action === 'copy-link') {
      closeModal({ refresh: false });
      const post = getPost(target.dataset.id);
      if (post) {
        const base = location.href.split('#')[0];
        copyText(base + '#/u/' + post.author).then(function (ok) {
          toast(ok ? 'Link copied' : 'Could not copy the link');
        });
      }
      return;
    }
    if (action === 'delete-post') { deletePost(target.dataset.id); return; }
    if (action === 'report-post') {
      closeModal({ refresh: false });
      toast('Reports are disabled in this prototype.');
      return;
    }
    if (action === 'menu-saved') { closeModal({ refresh: false }); go('#/profile/saved'); return; }
    if (action === 'menu-theme') {
      closeModal({ refresh: false });
      setTheme(state.theme === 'dark' ? 'light' : 'dark');
      return;
    }
    if (action === 'menu-settings') {
      closeModal({ refresh: false });
      toast('Settings are not part of this prototype yet.');
      return;
    }
    if (action === 'new-message') { openNewMessageSheet(); return; }
    if (action === 'start-chat') {
      closeModal({ refresh: false });
      openChatWith(target.dataset.user);
      return;
    }
    if (action === 'message-info') {
      toast('Conversation details are not wired up yet.');
      return;
    }
    if (action === 'highlight') {
      toast('Highlights are illustrative in this prototype.');
      return;
    }
    if (action === 'footer') {
      event.preventDefault();
      toast('This is a static prototype — links are illustrative.');
      return;
    }
    if (action === 'noop') {
      event.preventDefault();
    }
  }

  function onSubmit(event) {
    const form = event.target.closest('form[data-form]');
    if (!form) return;

    event.preventDefault();
    const kind = form.dataset.form;

    if (kind === 'comment') { handleCommentSubmit(form); return; }
    if (kind === 'message') { handleMessageSubmit(form); return; }
    if (kind === 'create') { handleCreateSubmit(form); return; }
    if (kind === 'edit-profile') { handleEditProfile(form); return; }
    if (kind === 'auth') { handleAuthSubmit(form); }
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      if (storyIndex !== null) { closeStory(); return; }
      if (modalRoot.children.length) { closeModal(); return; }
    }

    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      event.target.matches &&
      event.target.matches('.composer textarea')
    ) {
      event.preventDefault();
      const form = event.target.closest('form');
      if (form && form.requestSubmit) form.requestSubmit();
    }
  }

  function onInput(event) {
    if (event.target.id === 'search-input') {
      searchQuery = event.target.value;
      const body = document.getElementById('explore-body');
      if (body) body.innerHTML = exploreBody();
    }

    if (event.target.matches && event.target.matches('.composer textarea')) {
      const field = event.target;
      field.style.height = 'auto';
      field.style.height = Math.min(field.scrollHeight, 110) + 'px';
    }
  }

  function onDoubleClick(event) {
    const media = event.target.closest('.post-media');
    if (!media) return;
    const card = media.closest('.post');
    if (card) setLike(card.dataset.post, true, true);
  }

  function onTouchEnd(event) {
    const media = event.target.closest('.post-media');
    if (!media) return;

    const now = Date.now();
    if (now - lastTapAt < 320 && lastTapEl === media) {
      event.preventDefault();
      lastTapAt = 0;
      lastTapEl = null;
      const card = media.closest('.post');
      if (card) setLike(card.dataset.post, true, true);
    } else {
      lastTapAt = now;
      lastTapEl = media;
    }
  }

  /* =======================================================
     Boot
     ======================================================= */

  function init() {
    applyTheme(state.theme);

    if (!location.hash) {
      history.replaceState(null, '', '#/home');
    }

    window.addEventListener('hashchange', router);
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('input', onInput);
    view.addEventListener('dblclick', onDoubleClick);
    view.addEventListener('touchend', onTouchEnd, { passive: false });

    router();
  }

  init();
})();
