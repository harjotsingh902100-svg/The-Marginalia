(function () {
  const API_URL = 'https://script.google.com/macros/s/AKfycbzudhlMM82XUZ6E6feaVuDD29DAWM2FME-O9PNPcY3kloGY0L-Yl08uxuzJNspYCWw-Rg/exec';
  const CLIENT_ID = '743349602614-l1n50psue00i7qefanru983kjbo6rfb6.apps.googleusercontent.com';

  const STATE = {
    boot: null,
    session: null,
    idToken: sessionStorage.getItem('marginalia_id_token') || '',
    sessionId: sessionStorage.getItem('marginalia_sid') || ('sid_' + Math.random().toString(36).slice(2, 12)),
    selectedCategory: 'all',
    searchQuery: ''
  };
  sessionStorage.setItem('marginalia_sid', STATE.sessionId);

  const root = document.getElementById('app-root') || document.getElementById('app-content');
  const loader = document.getElementById('marginalia-loader');
  const nav = document.getElementById('site-nav');
  const navToggle = document.getElementById('nav-toggle');
  const headerSignInBtn = document.getElementById('contributor-signin-btn');

  const footerYear = document.getElementById('footer-year');
  if (footerYear) {
    footerYear.textContent = String(new Date().getFullYear());
  }

  let loaderClosed = false;
  function hideLoader() {
    if (!loader || loaderClosed) return;
    loaderClosed = true;
    loader.classList.add('is-open');
    setTimeout(function () {
      loader.classList.add('is-hidden');
      loader.setAttribute('aria-hidden', 'true');
    }, 1200);
  }

  function escapeText(v) {
    return String(v === null || v === undefined ? '' : v);
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(k => {
        const val = attrs[k];
        if (k === 'class') node.className = val;
        else if (k === 'text') node.textContent = val;
        else if (k.startsWith('on') && typeof val === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), val);
        } else if (val !== false && val !== null && val !== undefined) {
          node.setAttribute(k, String(val));
        }
      });
    }
    if (Array.isArray(children)) {
      children.forEach(ch => {
        if (ch === null || ch === undefined) return;
        if (typeof ch === 'string' || typeof ch === 'number') {
          node.appendChild(document.createTextNode(String(ch)));
        } else {
          node.appendChild(ch);
        }
      });
    }
    return node;
  }

  function formatSubtleDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  async function runGas(fnName) {
    const args = Array.prototype.slice.call(arguments, 1);
    const payload = args.length <= 1 ? args[0] : args;
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: fnName, payload: payload })
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error(text || 'Invalid response from backend');
    }
    if (data && data.ok === false) {
      throw new Error(data.error || data.message || 'Backend returned an error');
    }
    return data && data.data !== undefined ? data.data : data;
  }

  function getRoute() {
    const h = window.location.hash || '#/';
    const clean = h.startsWith('#') ? h.slice(1) : h;
    return clean || '/';
  }

  function navigate(path) {
    const target = path.startsWith('/') ? path : '/' + path;
    window.location.hash = '#' + target;
  }

  function updateNavActive(route) {
    if (!nav) return;
    nav.querySelectorAll('a[data-route]').forEach(a => {
      const r = a.getAttribute('data-route');
      a.classList.toggle('is-active', r === route || (r !== '/' && route.startsWith(r)));
    });
    const authLink = document.getElementById('nav-auth-link');
    if (authLink) {
      if (STATE.session) {
        authLink.textContent = STATE.session.role === 'admin' ? 'Admin' : 'Dashboard';
        authLink.setAttribute('href', STATE.session.role === 'admin' ? '#/admin' : '#/dashboard');
        authLink.setAttribute('data-route', STATE.session.role === 'admin' ? '/admin' : '/dashboard');
      } else {
        authLink.textContent = 'Contributor Sign In';
        authLink.setAttribute('href', '#/login');
        authLink.setAttribute('data-route', '/login');
      }
    }
  }

  if (navToggle && nav) {
    navToggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
  }

  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-route]');
    if (link && nav && navToggle) {
      nav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });

  if (headerSignInBtn) {
    headerSignInBtn.addEventListener('click', (e) => {
      e.preventDefault();
      navigate('/login');
    });
  }

  /* ---------------- VIEWS ---------------- */

  function renderHome() {
    const data = STATE.boot || {};
    const frag = document.createDocumentFragment();

    const hero = el('section', { class: 'hero-band' }, [
      el('div', null, [
        el('div', { class: 'hero-kicker', text: 'Creative & Intellectual Society' }),
        el('h1', { class: 'hero-title', text: 'The Marginalia' }),
        el('p', { class: 'hero-tagline', text: data.tagline || 'Notes from the margins of art, science, culture & inquiry.' }),
        el('p', {
          class: 'hero-intro',
          text: 'An independent creative publication and multidisciplinary intellectual society where literature meets inquiry-spanning poetry, prose, essays, visual art, music, psychology, philosophy, science, and live gatherings.'
        }),
                        el('div', { class: 'hero-actions' }, [
          el('a', { href: '#/journal', 'data-route': '/journal', class: 'btn btn-primary', text: 'Explore the Journal' }),
          el('button', {
            type: 'button',
            class: 'btn btn-secondary serendipity-btn',
            text: '§ Pull from the Stack',
            onclick: function () {
              const items = Array.isArray(data.journal) ? data.journal : [];
              if (!items.length) {
                navigate('/journal');
                return;
              }
              const pick = items[Math.floor(Math.random() * items.length)];
              navigate('/article/' + encodeURIComponent(pick.slug || pick.submission_id));
            }
          })
        ])
      ]),
      el('aside', { class: 'editorial-collage', 'aria-label': 'Disciplines' }, [
                el('ul', { class: 'disciplines-list' }, [
          ['Poetry, Prose & Creative Writing', 'I', 'poetry'],
          ['Essays & Opinion', 'II', 'essay'],
          ['Photography & Visual Art', 'III', 'visual'],
          ['Music & Culture', 'IV', 'music'],
          ['Psychology & Philosophy', 'V', 'psychology'],
          ['Science & Academic Writing', 'VI', 'science'],
          ['Events, Workshops & Exhibitions', 'VII', '__events__']
        ].map(function (row) {
          const label = row[0];
          const numeral = row[1];
          const keyword = row[2];
          return el('li', {
            class: 'discipline-link',
            role: 'button',
            tabindex: '0',
            onclick: function () {
              if (keyword === '__events__') {
                navigate('/events');
                return;
              }
              const match = (data.categories || []).find(function (c) {
                return String(c.name || '').toLowerCase().indexOf(keyword) !== -1;
              });
              STATE.selectedCategory = match ? match.category_id : 'all';
              STATE.searchQuery = match ? '' : keyword;
              navigate('/journal');
            },
            onkeydown: function (e) {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.currentTarget.click();
              }
            }
          }, [
            el('span', { text: label }),
            el('span', { text: numeral })
          ]);
        }))
      ])
    ]);
    frag.appendChild(hero);

    // Recently Published Slideshow
    const recentItems = (Array.isArray(data.journal) ? data.journal.slice() : []).sort(function (a, b) {
      const da = new Date(a.published_at || a.created_at || 0).getTime();
      const db = new Date(b.published_at || b.created_at || 0).getTime();
      return db - da;
    }).slice(0, 6);

    const recentSection = el('section', { class: 'section-block' }, [
      el('div', { class: 'section-header' }, [
        el('h2', { class: 'section-title', text: 'Recently Published' }),
        el('a', { href: '#/journal', 'data-route': '/journal', class: 'section-sub', text: 'All dispatches ->' })
      ])
    ]);

    if (recentItems.length === 0) {
      recentSection.appendChild(el('p', { class: 'section-sub', text: 'Newly published pieces will slide through here as issues go live.' }));
    } else {
      let slideIdx = 0;

      const box = el('div', {
        class: 'recent-slideshow',
        onmouseenter: function () {
          if (window.__marginaliaSlideTimer) {
            clearInterval(window.__marginaliaSlideTimer);
            window.__marginaliaSlideTimer = null;
          }
        },
        onmouseleave: function () { startAuto(); }
      });

      const frame = el('div', { class: 'recent-slide-frame' });
      const textCol = el('div');
      const actionCol = el('div', { class: 'recent-slide-controls' });
      const dotsRow = el('div', { class: 'recent-dots' });

      function showSlide(nextIndex, animate) {
        const count = recentItems.length;
        slideIdx = ((nextIndex % count) + count) % count;
        const item = recentItems[slideIdx];

        const applyContent = function () {
          textCol.innerHTML = '';
          const authorName = (item.author && item.author.display_name) || item.attribution_name || 'Contributor';
          const dateLabel = formatSubtleDate(item.published_at || item.created_at);

          textCol.appendChild(el('div', { class: 'recent-slide-meta' }, [
            el('span', { class: 'recent-badge', text: 'Recent #' + (slideIdx + 1) }),
            item.category_name ? el('span', { class: 'subtle-date', text: item.category_name }) : null
          ]));

          textCol.appendChild(el('h3', { class: 'recent-slide-title' }, [
            el('a', {
              href: '#/article/' + encodeURIComponent(item.slug),
              'data-route': '/article/' + item.slug,
              text: item.title
            })
          ]));

          if (item.short_description) {
            textCol.appendChild(el('p', { class: 'recent-slide-excerpt', text: item.short_description }));
          }

          textCol.appendChild(el('div', {
            class: 'subtle-date',
            text: authorName + (dateLabel ? ' · ' + dateLabel : '')
          }));

          actionCol.innerHTML = '';
          actionCol.appendChild(el('button', {
            type: 'button',
            class: 'recent-ctrl-btn',
            'aria-label': 'Previous article',
            text: '←',
            onclick: function () { showSlide(slideIdx - 1, true); startAuto(); }
          }));
          actionCol.appendChild(el('button', {
            type: 'button',
            class: 'recent-ctrl-btn',
            'aria-label': 'Next article',
            text: '→',
            onclick: function () { showSlide(slideIdx + 1, true); startAuto(); }
          }));
          actionCol.appendChild(el('a', {
            href: '#/article/' + encodeURIComponent(item.slug),
            'data-route': '/article/' + item.slug,
            class: 'btn btn-secondary',
            text: 'Read'
          }));

          Array.prototype.forEach.call(dotsRow.children, function (dot, i) {
            dot.classList.toggle('is-active', i === slideIdx);
          });
        };

        if (animate) {
          frame.classList.add('is-fading');
          setTimeout(function () {
            applyContent();
            frame.classList.remove('is-fading');
          }, 220);
        } else {
          applyContent();
        }
      }

      recentItems.forEach(function (_, i) {
        dotsRow.appendChild(el('button', {
          type: 'button',
          class: 'recent-dot' + (i === 0 ? ' is-active' : ''),
          'aria-label': 'Go to slide ' + (i + 1),
          onclick: function () { showSlide(i, true); startAuto(); }
        }));
      });

      function startAuto() {
        if (window.__marginaliaSlideTimer) {
          clearInterval(window.__marginaliaSlideTimer);
          window.__marginaliaSlideTimer = null;
        }
        if (recentItems.length > 1) {
          window.__marginaliaSlideTimer = setInterval(function () {
            showSlide(slideIdx + 1, true);
          }, 4500);
        }
      }

      frame.appendChild(textCol);
      frame.appendChild(actionCol);
      box.appendChild(frame);
      box.appendChild(dotsRow);
      recentSection.appendChild(box);
      showSlide(0, false);
      startAuto();
    }

    frag.appendChild(recentSection);

    const picksSection = el('section', { class: 'section-block' }, [
      el('div', { class: 'section-header' }, [
        el('h2', { class: 'section-title', text: "Editor's Picks" }),
        el('a', { href: '#/journal', 'data-route': '/journal', class: 'section-sub', text: 'Full archive ->' })
      ])
    ]);
    if (!data.editorsPicks || data.editorsPicks.length === 0) {
      picksSection.appendChild(el('p', { class: 'section-sub', text: 'Curated selections will appear here as issues are released.' }));
    } else {
      const grid = el('div', { class: 'picks-grid' });
      data.editorsPicks.forEach(item => {
        const card = el('article', { class: 'pick-item' }, [
          item.cover_url ? el('img', { src: item.cover_url, alt: item.title, class: 'pick-cover' }) : null,
          el('div', { class: 'pick-cat', text: item.category_name }),
          el('h3', { class: 'pick-title' }, [
            el('a', { href: '#/article/' + encodeURIComponent(item.slug), 'data-route': '/article/' + item.slug, text: item.title })
          ]),
          el('p', { class: 'pick-excerpt', text: item.short_description }),
          el('div', {
            class: 'subtle-date',
            text: (item.author && item.author.display_name ? item.author.display_name + ' · ' : '') + formatSubtleDate(item.published_at)
          })
        ]);
        grid.appendChild(card);
      });
      picksSection.appendChild(grid);
    }
    frag.appendChild(picksSection);

    const eventsSection = el('section', { class: 'section-block' }, [
      el('div', { class: 'section-header' }, [
        el('h2', { class: 'section-title', text: 'Upcoming Events' }),
        el('a', { href: '#/events', 'data-route': '/events', class: 'section-sub', text: 'All events & competitions ->' })
      ])
    ]);
    if (!data.upcomingEvents || data.upcomingEvents.length === 0) {
      eventsSection.appendChild(el('p', { class: 'section-sub', text: 'No upcoming gatherings scheduled right now.' }));
    } else {
      const list = el('ul', { class: 'simple-list' });
      data.upcomingEvents.forEach(ev => {
        list.appendChild(el('li', null, [
          el('a', { href: '#/event/' + encodeURIComponent(ev.event_id), 'data-route': '/event/' + ev.event_id, text: ev.title }),
          el('span', { class: 'subtle-date', text: (ev.event_type ? ev.event_type + ' · ' : '') + formatSubtleDate(ev.event_date) })
        ]));
      });
      eventsSection.appendChild(list);
    }
    frag.appendChild(eventsSection);

        const aboutSection = el('section', { class: 'section-block', id: 'about' }, [
      el('div', { class: 'section-header' }, [
        el('h2', { class: 'section-title', text: 'About The Marginalia' }),
        el('span', { class: 'section-sub', text: 'Masthead & Manifesto' })
      ]),
      el('div', { class: 'about-editorial' }, [
        el('div', null, [
          el('p', {
            class: 'about-manifesto',
            text: 'The Marginalia exists for the notes written in the margins—where disciplined scholarship meets imaginative risk. We publish thoughtful creative and intellectual work across disciplines and host conversations, workshops, exhibitions, and competitions open to curious minds.'
          }),
          el('blockquote', {
            class: 'about-pullquote',
            text: '“Where literature meets inquiry, and every footnote is allowed a voice of its own.”'
          })
        ]),
        el('div', { class: 'about-ledger' }, [
          el('div', { class: 'about-ledger-row' }, [
            el('div', { class: 'about-ledger-role', text: 'Editorial & Society' }),
            el('div', { class: 'about-ledger-name', text: 'Founding Editorial Circle' }),
            el('div', { class: 'about-ledger-desc', text: 'Curating print-grade essays, poetry, and visual inquiry.' })
          ]),
          el('div', { class: 'about-ledger-row' }, [
            el('div', { class: 'about-ledger-role', text: 'Programming & Gatherings' }),
            el('div', { class: 'about-ledger-name', text: 'Events & Competitions Desk' }),
            el('div', { class: 'about-ledger-desc', text: 'Hosting salons, workshops, exhibitions, and open calls.' })
          ]),
          el('div', { class: 'about-ledger-row' }, [
            el('div', { class: 'about-ledger-role', text: 'Cross-Disciplinary Craft' }),
            el('div', { class: 'about-ledger-name', text: 'Visual, Cultural & Science Fellows' }),
            el('div', { class: 'about-ledger-desc', text: 'Bridging arts, humanities, music, and empirical thought.' })
          ])
        ])
      ]),
      el('div', { class: 'about-founder' }, [
        el('div', { class: 'about-founder-kicker', text: '§ Founder' }),
        el('h3', { class: 'about-founder-name', text: 'Harjot Singh' }),
        el('div', { class: 'about-founder-rule' }),
        el('div', { class: 'about-founder-label', text: 'Favourite Line' }),
        el('p', {
          class: 'about-founder-line',
          text: '“the cold never lasts my darling, it just teaches your heart how to burn.”'
        })
      ]),
      el('div', { class: 'about-colophon' }, [
        el('span', { text: '§ Independent Digital Print · Est. 2026' }),
        el('div', { style: 'display:flex;gap:14px;flex-wrap:wrap' }, [
          el('a', { href: '#/propose', 'data-route': '/propose', class: 'section-sub', text: 'Propose an idea ->' }),
          el('a', { href: '#/contact', 'data-route': '/contact', class: 'section-sub', text: 'Write to the desk ->' })
        ])
      ])
    ]);
    frag.appendChild(aboutSection);

    const newsSection = el('section', { class: 'section-block' }, [
      el('div', { class: 'section-header' }, [
        el('h2', { class: 'section-title', text: 'Dispatches & Newsletter' }),
        el('span', { class: 'section-sub', text: 'Receive notices when new publications and events go live.' })
      ]),
      renderNewsletterForm()
    ]);
    frag.appendChild(newsSection);

    root.innerHTML = '';
    root.appendChild(frag);
  }

  function renderNewsletterForm() {
    const statusBox = el('div');
    const nameInput = el('input', { type: 'text', placeholder: 'Your name (optional)' });
    const emailInput = el('input', { type: 'email', required: true, placeholder: 'you@example.com' });
    const form = el('form', {
      class: 'form-grid',
      onsubmit: async function (e) {
        e.preventDefault();
        statusBox.innerHTML = '';
        try {
          const res = await runGas('apiSubscribeNewsletter', {
            name: nameInput.value,
            email: emailInput.value
          });
          statusBox.appendChild(el('div', { class: 'notice', text: res.message || 'Subscribed.' }));
          form.reset();
        } catch (err) {
          statusBox.appendChild(el('div', { class: 'notice', text: err.message }));
        }
      }
    }, [
      el('div', { class: 'field' }, [el('label', { text: 'Name' }), nameInput]),
      el('div', { class: 'field' }, [el('label', { text: 'Email *' }), emailInput]),
      el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Subscribe' })]),
      statusBox
    ]);
    return form;
  }

  function renderJournal() {
    const data = STATE.boot || {};
    const frag = document.createDocumentFragment();
    frag.appendChild(el('div', { class: 'section-header' }, [
      el('h1', { class: 'section-title', text: 'Journal & Creative Archive' }),
      el('span', { class: 'section-sub', text: 'Read online · Curated & approved works' })
    ]));

    const searchInput = el('input', {
      type: 'search',
      placeholder: 'Search by title, author, or keyword...',
      value: STATE.searchQuery,
      oninput: function () {
        STATE.searchQuery = searchInput.value;
        drawResults();
      }
    });

    const catSelect = el('select', {
      onchange: function () {
        STATE.selectedCategory = catSelect.value;
        drawResults();
      }
    }, [el('option', { value: 'all', text: 'All Categories' })].concat(
      (data.categories || []).map(c => el('option', { value: c.category_id, text: c.name }))
    ));
    catSelect.value = STATE.selectedCategory;

    frag.appendChild(el('div', { class: 'form-grid', style: 'margin-bottom:28px' }, [
      el('div', { class: 'field' }, [el('label', { text: 'Search' }), searchInput]),
      el('div', { class: 'field' }, [el('label', { text: 'Category' }), catSelect])
    ]));

    const resultsContainer = el('div', { class: 'picks-grid' });
    frag.appendChild(resultsContainer);

    function drawResults() {
      resultsContainer.innerHTML = '';
      const q = STATE.searchQuery.toLowerCase().trim();
      const filtered = (data.journal || []).filter(item => {
        const catMatch = STATE.selectedCategory === 'all' || item.category_id === STATE.selectedCategory;
        if (!catMatch) return false;
        if (!q) return true;
        const hay = [
          item.title,
          item.short_description,
          item.keywords,
          item.author && item.author.display_name
        ].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });

      if (filtered.length === 0) {
        resultsContainer.appendChild(el('p', { class: 'section-sub', text: 'No published works match your filter.' }));
        return;
      }

      filtered.forEach(item => {
        const authorLink = (item.author && item.author.profile_slug)
          ? el('a', { href: '#/contributor/' + encodeURIComponent(item.author.profile_slug), 'data-route': '/contributor/' + item.author.profile_slug, text: item.author.display_name })
          : el('span', { text: (item.author && item.author.display_name) || 'Contributor' });

        resultsContainer.appendChild(el('article', { class: 'pick-item' }, [
          item.cover_url ? el('img', { src: item.cover_url, alt: item.title, class: 'pick-cover' }) : null,
          el('div', { class: 'pick-cat', text: item.category_name }),
          el('h2', { class: 'pick-title' }, [
            el('a', { href: '#/article/' + encodeURIComponent(item.slug), 'data-route': '/article/' + item.slug, text: item.title })
          ]),
          el('p', { class: 'pick-excerpt', text: item.short_description }),
          el('div', { class: 'subtle-date' }, [authorLink, el('span', { text: ' · ' + formatSubtleDate(item.published_at) })])
        ]));
      });
    }

    drawResults();
    root.innerHTML = '';
    root.appendChild(frag);
  }

    function renderArticle(slug) {
    const data = STATE.boot || {};
    const journal = data.journal || [];
    const idx = journal.findIndex(w => w.slug === slug || w.submission_id === slug);
    const item = idx !== -1 ? journal[idx] : null;
    if (!item) {
      render404('Article not found.');
      return;
    }

    const authorEl = (item.author && item.author.profile_slug)
      ? el('a', { href: '#/contributor/' + encodeURIComponent(item.author.profile_slug), 'data-route': '/contributor/' + item.author.profile_slug, text: item.author.display_name })
      : el('span', { text: (item.author && item.author.display_name) || 'Contributor' });

    const shell = el('article', { class: 'article-shell' }, [
      el('div', { class: 'pick-cat', text: item.category_name }),
      el('h1', { class: 'article-title', text: item.title }),
      el('div', { class: 'article-byline' }, [
        authorEl,
        el('span', { class: 'subtle-date', text: formatSubtleDate(item.published_at) })
      ]),
      item.cover_url ? el('img', { src: item.cover_url, alt: item.title, class: 'article-cover' }) : null,
      el('div', { class: 'article-body', text: item.content_text || '' })
    ]);

    const folioNum = String(idx + 1).padStart(3, '0');
    const disciplineMap = [
      ['I', ['poetry', 'prose', 'creative']],
      ['II', ['essay', 'opinion']],
      ['III', ['photo', 'visual', 'art']],
      ['IV', ['music', 'culture']],
      ['V', ['psych', 'philosoph']],
      ['VI', ['science', 'academic']],
      ['VII', ['event', 'workshop', 'exhibition']]
    ];
    const catLower = String(item.category_name || '').toLowerCase();
    const matchedNumeral = (disciplineMap.find(function (entry) {
      return entry[1].some(function (kw) { return catLower.indexOf(kw) !== -1; });
    }) || ['§'])[0];

    const publishedStamp = item.published_at ? formatSubtleDate(item.published_at).toUpperCase() : 'ARCHIVE EDITION';

    const stamp = el('div', { class: 'folio-stamp', 'aria-label': 'Archival folio stamp' }, [
      el('div', { class: 'folio-stamp-meta' }, [
        el('div', {
          class: 'folio-stamp-code',
          text: 'FOLIO NO. ' + folioNum + (item.category_name ? ' · ' + item.category_name : '')
        }),
        el('p', {
          class: 'folio-stamp-note',
          text: 'Ex bibliotheca marginalium — entered into the bound ledger.'
        }),
        el('span', {
          class: 'folio-stamp-sub',
          text: 'THE MARGINALIA · ' + publishedStamp
        })
      ]),
      el('div', { class: 'folio-stamp-badge', 'aria-hidden': 'true' }, [
        el('span', { class: 'folio-stamp-numeral', text: matchedNumeral }),
        el('span', { class: 'folio-stamp-tag', text: 'FOLIO' })
      ])
    ]);
    shell.appendChild(stamp);

    root.innerHTML = '';
    root.appendChild(shell);
  }

  function renderEvents(eventId) {
    const data = STATE.boot || {};
    const events = data.allEvents || [];
    if (eventId) {
      const ev = events.find(x => x.event_id === eventId);
      if (!ev) {
        render404('Event not found.');
        return;
      }
      const wrap = el('article', { class: 'article-shell' }, [
        el('div', { class: 'pick-cat', text: ev.event_type || 'Event' }),
        el('h1', { class: 'article-title', text: ev.title }),
        el('div', { class: 'article-byline' }, [
          el('span', { text: formatSubtleDate(ev.event_date) }),
          ev.location ? el('span', { text: ' · ' + ev.location }) : null
        ]),
        el('p', { class: 'article-body', text: ev.full_description || ev.short_description || '' })
      ]);
      if (ev.photos && ev.photos.length) {
        ev.photos.forEach(url => {
          wrap.appendChild(el('img', { src: url, alt: ev.title, class: 'article-cover' }));
        });
      }
      root.innerHTML = '';
      root.appendChild(wrap);
      return;
    }

    const frag = document.createDocumentFragment();
    frag.appendChild(el('div', { class: 'section-header' }, [
      el('h1', { class: 'section-title', text: 'Events & Competitions' }),
      el('span', { class: 'section-sub', text: 'Gatherings, workshops, exhibitions & open calls' })
    ]));

    if (!events.length) {
      frag.appendChild(el('p', { class: 'section-sub', text: 'No published events right now.' }));
    } else {
      const list = el('ul', { class: 'simple-list' });
      events.forEach(ev => {
        list.appendChild(el('li', null, [
          el('div', null, [
            el('a', { href: '#/event/' + encodeURIComponent(ev.event_id), 'data-route': '/event/' + ev.event_id, text: ev.title }),
            el('div', { class: 'pick-excerpt', text: ev.short_description })
          ]),
          el('span', { class: 'subtle-date', text: (ev.event_type ? ev.event_type + ' · ' : '') + formatSubtleDate(ev.event_date) })
        ]));
      });
      frag.appendChild(list);
    }

    root.innerHTML = '';
    root.appendChild(frag);
  }

  function renderContributors(slug) {
    const data = STATE.boot || {};
    const contributors = data.contributors || [];
    if (slug) {
      const c = contributors.find(x => x.profile_slug === slug);
      if (!c) {
        render404('Contributor profile not found.');
        return;
      }
      const box = el('div', { class: 'article-shell' }, [
        c.photo_url ? el('img', { src: c.photo_url, alt: c.display_name, class: 'pick-cover', style: 'max-width:240px' }) : null,
        el('h1', { class: 'article-title', text: c.display_name }),
        c.short_bio ? el('p', { class: 'hero-tagline', text: c.short_bio }) : null,
        c.full_bio ? el('p', { class: 'article-body', text: c.full_bio }) : null
      ]);
      if (c.works && c.works.length) {
        box.appendChild(el('h2', { class: 'section-title', style: 'margin-top:28px', text: 'Published Works' }));
        const ul = el('ul', { class: 'simple-list' });
        c.works.forEach(w => {
          ul.appendChild(el('li', null, [
            el('a', { href: '#/article/' + encodeURIComponent(w.slug), 'data-route': '/article/' + w.slug, text: w.title }),
            el('span', { class: 'subtle-date', text: w.category_name })
          ]));
        });
        box.appendChild(ul);
      }
      root.innerHTML = '';
      root.appendChild(box);
      return;
    }

    const frag = document.createDocumentFragment();
    frag.appendChild(el('div', { class: 'section-header' }, [
      el('h1', { class: 'section-title', text: 'Contributors' })
    ]));
    const grid = el('div', { class: 'picks-grid' });
    contributors.forEach(c => {
      const card = el('article', { class: 'pick-item' }, [
        c.photo_url ? el('img', { src: c.photo_url, alt: c.display_name, class: 'pick-cover' }) : null,
        el('h2', { class: 'pick-title' }, [
          el('a', { href: '#/contributor/' + encodeURIComponent(c.profile_slug), 'data-route': '/contributor/' + c.profile_slug, text: c.display_name })
        ]),
        c.short_bio ? el('p', { class: 'pick-excerpt', text: c.short_bio }) : null
      ]);
      grid.appendChild(card);
    });
    frag.appendChild(grid);
    root.innerHTML = '';
    root.appendChild(frag);
  }

  function renderContact() {
    const out = el('div');
    const nameI = el('input', { type: 'text', required: true });
    const emailI = el('input', { type: 'email', required: true });
    const subjI = el('input', { type: 'text', placeholder: 'Partnership / Collaboration / Enquiry' });
    const msgI = el('textarea', { rows: 5, required: true });

    const form = el('form', {
      class: 'form-grid',
      onsubmit: async function (e) {
        e.preventDefault();
        out.innerHTML = '';
        try {
          const res = await runGas('apiSubmitContact', {
            name: nameI.value,
            email: emailI.value,
            subject: subjI.value,
            message: msgI.value
          });
          out.appendChild(el('div', { class: 'notice', text: res.message || 'Message sent.' }));
          form.reset();
        } catch (err) {
          out.appendChild(el('div', { class: 'notice', text: err.message }));
        }
      }
    }, [
      el('div', { class: 'field' }, [el('label', { text: 'Your Name *' }), nameI]),
      el('div', { class: 'field' }, [el('label', { text: 'Email *' }), emailI]),
      el('div', { class: 'field' }, [el('label', { text: 'Subject' }), subjI]),
      el('div', { class: 'field' }, [el('label', { text: 'Message *' }), msgI]),
      el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Send Note' })]),
      out
    ]);

    root.innerHTML = '';
    root.appendChild(el('div', null, [
      el('div', { class: 'section-header' }, [
        el('h1', { class: 'section-title', text: 'Contact & Collaborations' })
      ]),
      form
    ]));
  }

  function renderPropose() {
    const out = el('div');
    const nameI = el('input', { type: 'text', required: true });
    const emailI = el('input', { type: 'email', required: true });
    const typeS = el('select', null, [
      'Event', 'Workshop', 'Exhibition', 'Collaboration', 'Creative Initiative'
    ].map(t => el('option', { value: t, text: t })));
    const titleI = el('input', { type: 'text', required: true });
    const timeI = el('input', { type: 'text', placeholder: 'Suggested month or timeframe' });
    const descI = el('textarea', { rows: 5, required: true });

    const form = el('form', {
      class: 'form-grid',
      onsubmit: async function (e) {
        e.preventDefault();
        out.innerHTML = '';
        try {
          const res = await runGas('apiSubmitProposal', {
            name: nameI.value,
            email: emailI.value,
            type: typeS.value,
            title: titleI.value,
            timeline: timeI.value,
            description: descI.value
          });
          out.appendChild(el('div', { class: 'notice', text: res.message || 'Proposal submitted.' }));
          form.reset();
        } catch (err) {
          out.appendChild(el('div', { class: 'notice', text: err.message }));
        }
      }
    }, [
      el('div', { class: 'field' }, [el('label', { text: 'Your Name *' }), nameI]),
      el('div', { class: 'field' }, [el('label', { text: 'Email *' }), emailI]),
      el('div', { class: 'field' }, [el('label', { text: 'Proposal Type' }), typeS]),
      el('div', { class: 'field' }, [el('label', { text: 'Idea Title *' }), titleI]),
      el('div', { class: 'field' }, [el('label', { text: 'Suggested Timeline' }), timeI]),
      el('div', { class: 'field' }, [el('label', { text: 'Description *' }), descI]),
      el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Submit Proposal' })]),
      out
    ]);

    root.innerHTML = '';
    root.appendChild(el('div', null, [
      el('div', { class: 'section-header' }, [
        el('h1', { class: 'section-title', text: 'Propose an Idea' }),
        el('span', { class: 'section-sub', text: 'Events, workshops, exhibitions, collaborations & initiatives' })
      ]),
      form
    ]));
  }

  function renderLogin() {
    const statusBox = el('div');
    const gsiMount = el('div', { id: 'gsi-btn-mount' });

    const wrap = el('div', { class: 'article-shell' }, [
      el('h1', { class: 'article-title', text: 'Contributor & Editorial Sign In' }),
      el('p', {
        class: 'hero-intro',
        text: 'Sign in with your Google account to manage your contributor profile, track your submission, or access the editorial desk.'
      }),
      gsiMount,
      statusBox
    ]);

    root.innerHTML = '';
    root.appendChild(wrap);

    const clientId = (STATE.boot && STATE.boot.googleClientId) || CLIENT_ID;
    if (!clientId) {
      statusBox.appendChild(el('div', { class: 'notice', text: 'Google Client ID not configured.' }));
      return;
    }

    function initGsi() {
      if (!window.google || !window.google.accounts || !window.google.accounts.id) {
        setTimeout(initGsi, 200);
        return;
      }
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async function (response) {
          if (!response || !response.credential) return;
          statusBox.innerHTML = '';
          statusBox.appendChild(el('div', { class: 'notice', text: 'Verifying session...' }));
          try {
            STATE.idToken = response.credential;
            sessionStorage.setItem('marginalia_id_token', STATE.idToken);
            const user = await runGas('apiVerifySession', STATE.idToken);
            STATE.session = user;
            updateNavActive(getRoute());
            navigate(user && user.role === 'admin' ? '/admin' : '/dashboard');
          } catch (err) {
            statusBox.innerHTML = '';
            statusBox.appendChild(el('div', { class: 'notice', text: err.message }));
          }
        }
      });
      window.google.accounts.id.renderButton(gsiMount, {
        theme: 'outline',
        size: 'large',
        text: 'signin_with'
      });
    }
    initGsi();
  }

  function render404(msg) {
    root.innerHTML = '';
    root.appendChild(el('div', { class: 'page-404' }, [
      el('div', { class: 'code-404', text: '404' }),
      el('h1', { class: 'section-title', text: 'Lost in the Margins' }),
      el('p', { class: 'hero-intro', style: 'margin:12px auto 24px', text: msg || 'The page you looked for does not exist in this edition.' }),
      el('a', { href: '#/', 'data-route': '/', class: 'btn btn-primary', text: 'Return Home' })
    ]));
  }

  function renderRoute() {
    if (!root) return;
    if (window.__marginaliaSlideTimer) {
      clearInterval(window.__marginaliaSlideTimer);
      window.__marginaliaSlideTimer = null;
    }

    let route = getRoute();
    if (window.__INITIAL_ROUTE__ && window.__INITIAL_ROUTE__.page && window.location.hash === '') {
      const p = window.__INITIAL_ROUTE__.page;
      const s = window.__INITIAL_ROUTE__.slug;
      window.__INITIAL_ROUTE__ = null;
      route = s ? ('/' + p + '/' + s) : ('/' + p);
    }

    updateNavActive(route);

    runGas('apiLogPageView', route, STATE.sessionId).catch(function () {});

    if (route === '/' || route === '') {
      renderHome();
    } else if (route === '/journal') {
      renderJournal();
    } else if (route.startsWith('/article/')) {
      renderArticle(decodeURIComponent(route.slice('/article/'.length)));
    } else if (route === '/events') {
      renderEvents('');
    } else if (route.startsWith('/event/')) {
      renderEvents(decodeURIComponent(route.slice('/event/'.length)));
    } else if (route === '/contributors') {
      renderContributors('');
    } else if (route.startsWith('/contributor/')) {
      renderContributors(decodeURIComponent(route.slice('/contributor/'.length)));
    } else if (route === '/contact') {
      renderContact();
    } else if (route === '/propose') {
      renderPropose();
    } else if (route === '/login') {
      renderLogin();
    } else if (route === '/dashboard') {
      if (!STATE.session) {
        navigate('/login');
        return;
      }
      if (typeof window.renderContributorDashboardView === 'function') {
        window.renderContributorDashboardView({ root, el, runGas, STATE, formatSubtleDate });
      }
    } else if (route === '/admin') {
      if (!STATE.session) {
        navigate('/login');
        return;
      }
      if (STATE.session.role !== 'admin') {
        navigate('/dashboard');
        return;
      }
      if (typeof window.renderAdminDashboardView === 'function') {
        window.renderAdminDashboardView({ root, el, runGas, STATE, formatSubtleDate });
      }
    } else {
      if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
        renderHome();
      } else {
        render404('Unknown route: ' + route);
      }
    }
  }

  window.addEventListener('hashchange', renderRoute);
  function renderSkeletonHome() {
    if (!root) return;
    const frag = document.createDocumentFragment();
    frag.appendChild(el('section', { class: 'section-block' }, [
      el('div', { class: 'section-header' }, [
        el('div', { class: 'skel', style: 'width:190px;height:26px' })
      ]),
      el('div', { class: 'skel-card' }, [
        el('div', { class: 'skel skel-badge' }),
        el('div', { class: 'skel skel-title lg' }),
        el('div', { class: 'skel skel-line' }),
        el('div', { class: 'skel skel-line short' })
      ])
    ]));
    frag.appendChild(el('section', { class: 'section-block' }, [
      el('div', { class: 'section-header' }, [
        el('div', { class: 'skel', style: 'width:150px;height:26px' })
      ]),
      el('div', { class: 'picks-grid' }, [0, 1].map(function () {
        return el('div', { class: 'skel-card' }, [
          el('div', { class: 'skel skel-badge' }),
          el('div', { class: 'skel skel-title' }),
          el('div', { class: 'skel skel-line' }),
          el('div', { class: 'skel skel-line short' })
        ]);
      }))
    ]));
    root.innerHTML = '';
    root.appendChild(frag);
  }

  if (getRoute() === '/' || getRoute() === '') {
    renderSkeletonHome();
  }

    const netBanner = el('div', { class: 'editorial-net-banner', role: 'status', 'aria-live': 'polite' });
  const netTitle = el('p', { class: 'editorial-net-title' });
  const netMsg = el('p', { class: 'editorial-net-msg' });
  const netRetryBtn = el('button', {
    type: 'button',
    class: 'editorial-net-btn',
    text: 'Retry',
    onclick: function () { window.location.reload(); }
  });
  const netCloseBtn = el('button', {
    type: 'button',
    class: 'editorial-net-btn',
    'aria-label': 'Dismiss notice',
    text: '×',
    onclick: function () { netBanner.classList.remove('is-visible'); }
  });

  netBanner.appendChild(el('div', null, [netTitle, netMsg]));
  netBanner.appendChild(el('div', { class: 'editorial-net-actions' }, [netRetryBtn, netCloseBtn]));
  document.body.appendChild(netBanner);

  function showNetBanner(title, msg, showRetry) {
    netTitle.textContent = title;
    netMsg.textContent = msg;
    netRetryBtn.style.display = showRetry ? 'inline-block' : 'none';
    netBanner.classList.add('is-visible');
  }

  function hideNetBanner() {
    netBanner.classList.remove('is-visible');
  }

  window.addEventListener('offline', function () {
    showNetBanner(
      '§ The Telegraph Line Is Down',
      'You appear to be reading offline. We’ll hold your place in the margins until the signal returns.',
      false
    );
  });

  window.addEventListener('online', function () {
    showNetBanner(
      '§ Signal Restored',
      'The ink is flowing again—welcome back to the edition.',
      false
    );
    setTimeout(hideNetBanner, 2800);
  });

  let slowTimer = setTimeout(function () {
    if (!STATE.boot) {
      showNetBanner(
        '§ Still Consulting the Archives',
        'The pages are taking a little longer than usual to arrive. Thank you for your patience.',
        false
      );
    }
  }, 4500);
  runGas('apiGetBootstrapData')
    .then(async function (boot) {
      STATE.boot = boot || {};
      if (STATE.idToken) {
        try {
          STATE.session = await runGas('apiVerifySession', STATE.idToken);
        } catch (_) {
          STATE.idToken = '';
          sessionStorage.removeItem('marginalia_id_token');
        }
      }
      renderRoute();
            root.classList.remove('route-enter');
      void root.offsetWidth;
      root.classList.add('route-enter');
      hideLoader();
         clearTimeout(slowTimer);
   if (navigator.onLine) hideNetBanner();
    })
    .catch(function () {
      STATE.boot = {};
      renderRoute();
      hideLoader();
         clearTimeout(slowTimer);
   showNetBanner(
     '§ Dispatch Interrupted',
     'We couldn’t reach the editorial desk just now. Check your connection and try again.',
     true
   );
    });
})();
