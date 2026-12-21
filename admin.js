window.renderAdminDashboardView = function (ctx) {
  const { root, el, runGas, STATE, formatSubtleDate } = ctx;
  root.innerHTML = '';
  root.appendChild(el('div', { class: 'notice', text: 'Loading Editorial & Admin Desk...' }));

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = function () {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx !== -1 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });
  }

  async function confirmAndRun(confirmText, gasFnName, idValue, statusTargetEl) {
    if (!window.confirm(confirmText)) return;
    if (statusTargetEl) {
      statusTargetEl.innerHTML = '';
      statusTargetEl.appendChild(el('div', { class: 'notice', text: 'Processing...' }));
    }
    try {
      const res = await runGas(gasFnName, STATE.idToken, idValue);
      if (statusTargetEl) {
        statusTargetEl.innerHTML = '';
        statusTargetEl.appendChild(el('div', { class: 'notice', text: res.message || 'Done.' }));
      }
      setTimeout(() => window.renderAdminDashboardView(ctx), 500);
    } catch (err) {
      if (statusTargetEl) {
        statusTargetEl.innerHTML = '';
        statusTargetEl.appendChild(el('div', { class: 'notice', text: err.message }));
      } else {
        window.alert(err.message);
      }
    }
  }

  let activeTab = 'submissions';

  runGas('apiGetAdminDashboard', STATE.idToken)
    .then(data => {
      function draw() {
        root.innerHTML = '';
        const frag = document.createDocumentFragment();

        // Header
        frag.appendChild(el('div', { class: 'section-header' }, [
          el('div', null, [
            el('h1', { class: 'section-title', text: 'Editorial & Admin Desk' }),
            el('div', {
              class: 'section-sub',
              text:
                'Total site views: ' + data.analytics.totalViews +
                ' · ' + data.submissions.length + ' submissions' +
                ' · ' + data.subscribers.filter(s => s.status === 'active').length + ' active subscribers'
            })
          ]),
          el('button', {
            type: 'button',
            class: 'btn btn-secondary',
            text: 'Sign Out',
            onclick: function () {
              STATE.idToken = '';
              STATE.session = null;
              sessionStorage.removeItem('marginalia_id_token');
              window.location.hash = '#/login';
            }
          })
        ]));

        // Tabs
        const tabs = [
          { id: 'submissions', label: 'Submissions (' + data.submissions.length + ')' },
          { id: 'events', label: 'Events (' + data.events.length + ')' },
          { id: 'categories', label: 'Categories' },
          { id: 'inbox', label: 'Proposals & Inbox' },
          {
            id: 'applications',
            label: 'Applications (' + (data.users || []).filter(u => String(u.status || '').toLowerCase() === 'pending_approval').length + ')'
          },
          { id: 'users', label: 'Users (' + data.users.length + ')' },
          { id: 'newsletter', label: 'Newsletter & Stats' }
        ];
        const tabBar = el('div', {
          style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:24px;border-bottom:1px solid var(--border);padding-bottom:12px;'
        });
        tabs.forEach(t => {
          tabBar.appendChild(el('button', {
            type: 'button',
            class: 'btn ' + (activeTab === t.id ? 'btn-primary' : 'btn-secondary'),
            text: t.label,
            onclick: function () {
              activeTab = t.id;
              draw();
            }
          }));
        });
        frag.appendChild(tabBar);

        const panel = el('div');

        if (activeTab === 'applications') {
          const pendingContributors = (data.users || []).filter(
            u => String(u.status || '').toLowerCase() === 'pending_approval'
          );

          panel.appendChild(el('h2', {
            class: 'section-title',
            text: 'Applications (' + pendingContributors.length + ')'
          }));

          if (!pendingContributors.length) {
            panel.appendChild(el('p', {
              class: 'section-sub',
              text: 'No pending contributor applications right now.'
            }));
          } else {
            const appsUl = el('ul', { class: 'simple-list' });
            pendingContributors.forEach(u => {
              const actions = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
                el('button', {
                  type: 'button',
                  class: 'btn btn-primary',
                  text: 'Approve',
                  onclick: async function () {
                    await runGas('apiApproveContributor', STATE.idToken, u.user_id);
                    u.status = 'active';
                    u.role = 'contributor';
                    draw();
                  }
                }),
                el('button', {
                  type: 'button',
                  class: 'btn btn-secondary',
                  text: 'Reject',
                  onclick: function () {
                    showRejectApplicationModal_(u.display_name || u.email, async (reason) => {
                      await runGas('apiRejectContributor', STATE.idToken, u.user_id, reason);
                      u.status = 'active';
                      u.role = 'reader';
                      draw();
                    });
                  }
                })
              ]);

                            const infoChildren = [
                el('strong', { text: u.display_name || u.email }),
                el('div', { class: 'subtle-date', text: u.email })
              ];
              if (u.short_bio) {
                infoChildren.push(el('div', { class: 'pick-excerpt', text: u.short_bio }));
              }

              appsUl.appendChild(el('li', null, [
                el('div', null, infoChildren),
                actions
              ]));
            });
            panel.appendChild(appsUl);
          }
        } else if (activeTab === 'submissions') {
          if (!data.submissions.length) {
            panel.appendChild(el('p', { class: 'section-sub', text: 'No submissions yet.' }));
          } else {
            data.submissions.forEach(sub => {
              const statusSel = el('select', null, ['Submitted', 'Under Review', 'Approved', 'Rejected'].map(st =>
                el('option', { value: st, text: st })
              ));
              statusSel.value = sub.status;
              const pickChk = el('input', { type: 'checkbox' });
              pickChk.checked = Boolean(sub.is_editors_pick);
              const noteArea = el('textarea', {
                rows: 2,
                placeholder: 'Editorial notes (included in approval/rejection email)'
              });
              noteArea.value = sub.editorial_notes || '';
              const coverInput = el('input', { type: 'file', accept: 'image/*' });
              const pubInput = el('input', { type: 'date' });
              if (sub.published_at) pubInput.value = String(sub.published_at).slice(0, 10);
              const msg = el('div');

              const card = el('div', { class: 'pick-item', style: 'margin-bottom:20px;' }, [
                el('div', { class: 'section-header', style: 'margin-bottom:8px;' }, [
                  el('div', null, [
                    el('div', { class: 'pick-cat', text: sub.category_name + ' · ' + sub.status }),
                    el('h3', { class: 'pick-title', style: 'margin:4px 0;', text: sub.title }),
                    el('div', {
                      class: 'subtle-date',
                      text:
                        'By ' + sub.author_name +
                        (sub.author_email ? ' (' + sub.author_email + ')' : '') +
                        ' · ' + formatSubtleDate(sub.created_at)
                    })
                  ])
                ]),
                el('p', { class: 'pick-excerpt', text: sub.short_description }),
                sub.content_text
                  ? el('div', {
                      style: 'white-space:pre-line;font-size:0.9rem;background:var(--bg);padding:12px;border:1px solid var(--border);max-height:180px;overflow:auto;margin-bottom:12px;',
                      text: sub.content_text
                    })
                  : null,
                el('div', {
                  class: 'form-grid',
                  style: 'max-width:100%;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));'
                }, [
                  el('div', { class: 'field' }, [el('label', { text: 'Status' }), statusSel]),
                  el('div', { class: 'field' }, [el('label', { text: 'Publish Date' }), pubInput]),
                  el('div', { class: 'field' }, [el('label', { text: 'Upload Cover Artwork' }), coverInput]),
                  el('div', {
                    class: 'field',
                    style: 'display:flex;align-items:center;gap:8px;padding-top:24px;'
                  }, [
                    pickChk,
                    el('label', { text: "Feature as Editor's Pick", style: 'margin:0;' })
                  ])
                ]),
                el('div', { class: 'field', style: 'margin-top:12px;' }, [
                  el('label', { text: 'Editorial Notes' }),
                  noteArea
                ]),
                el('div', { style: 'margin-top:12px;' }, [
                  el('button', {
                    type: 'button',
                    class: 'btn btn-primary',
                    text: 'Save Review',
                    onclick: async function () {
                      msg.innerHTML = '';
                      try {
                        const payload = {
                          submission_id: sub.submission_id,
                          status: statusSel.value,
                          editorial_notes: noteArea.value,
                          is_editors_pick: pickChk.checked,
                          published_at: pubInput.value || ''
                        };
                        const f = coverInput.files && coverInput.files[0];
                        if (f) {
                          payload.coverBase64 = await fileToBase64(f);
                          payload.coverMimeType = f.type || 'image/jpeg';
                        }
                        const res = await runGas('apiAdminReviewSubmission', STATE.idToken, payload);
                        msg.appendChild(el('div', { class: 'notice', text: res.message }));
                        setTimeout(() => window.renderAdminDashboardView(ctx), 700);
                      } catch (err) {
                        msg.appendChild(el('div', { class: 'notice', text: err.message }));
                      }
                    }
                  })
                ]),
                msg
              ]);
              panel.appendChild(card);
            });
          }
        } else if (activeTab === 'events') {
          const evMsg = el('div');
          const eTitle = el('input', { type: 'text', required: true });
          const eType = el('select', null, ['Event', 'Workshop', 'Exhibition', 'Competition', 'Salon'].map(t =>
            el('option', { value: t, text: t })
          ));
          const eDate = el('input', { type: 'date' });
          const eLoc = el('input', { type: 'text', placeholder: 'Venue or Online' });
          const eShort = el('textarea', { rows: 2, placeholder: 'Short summary' });
          const eFull = el('textarea', { rows: 4, placeholder: 'Full event description' });
          const ePhoto = el('input', { type: 'file', accept: 'image/*' });

          panel.appendChild(el('form', {
            class: 'form-grid',
            style: 'margin-bottom:28px;',
            onsubmit: async function (e) {
              e.preventDefault();
              evMsg.innerHTML = '';
              try {
                const payload = {
                  title: eTitle.value,
                  event_type: eType.value,
                  event_date: eDate.value,
                  location: eLoc.value,
                  short_description: eShort.value,
                  full_description: eFull.value,
                  status: 'Published'
                };
                const f = ePhoto.files && ePhoto.files[0];
                if (f) {
                  payload.photoBase64 = await fileToBase64(f);
                  payload.photoMimeType = f.type || 'image/jpeg';
                }
                const res = await runGas('apiAdminSaveEvent', STATE.idToken, payload);
                evMsg.appendChild(el('div', { class: 'notice', text: res.message }));
                setTimeout(() => window.renderAdminDashboardView(ctx), 700);
              } catch (err) {
                evMsg.appendChild(el('div', { class: 'notice', text: err.message }));
              }
            }
          }, [
            el('h2', { class: 'section-title', text: 'Create Event / Competition' }),
            el('div', { class: 'field' }, [el('label', { text: 'Title *' }), eTitle]),
            el('div', { class: 'field' }, [el('label', { text: 'Type' }), eType]),
            el('div', { class: 'field' }, [el('label', { text: 'Date' }), eDate]),
            el('div', { class: 'field' }, [el('label', { text: 'Location' }), eLoc]),
            el('div', { class: 'field' }, [el('label', { text: 'Short Description' }), eShort]),
            el('div', { class: 'field' }, [el('label', { text: 'Full Description' }), eFull]),
            el('div', { class: 'field' }, [el('label', { text: 'Event Photo' }), ePhoto]),
            el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Publish Event' })]),
            evMsg
          ]));

          const evActionMsg = el('div', { style: 'margin-bottom:12px;' });
          panel.appendChild(evActionMsg);

          const ul = el('ul', { class: 'simple-list' });
          data.events.forEach(ev => {
            ul.appendChild(el('li', null, [
              el('div', null, [
                el('strong', { text: ev.title }),
                el('div', { class: 'subtle-date', text: ev.event_type + ' · ' + ev.location })
              ]),
              el('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
                el('span', { class: 'subtle-date', text: formatSubtleDate(ev.event_date) }),
                el('button', {
                  type: 'button',
                  class: 'btn btn-secondary',
                  text: 'Delete Event',
                  onclick: function () {
                    confirmAndRun(
                      'Delete "' + ev.title + '"? This cannot be undone.',
                      'apiAdminDeleteEvent',
                      ev.event_id,
                      evActionMsg
                    );
                  }
                })
              ])
            ]));
          });
          panel.appendChild(ul);
        } else if (activeTab === 'categories') {
          const cMsg = el('div');
          const cName = el('input', { type: 'text', required: true, placeholder: 'New category name' });
          const cOrder = el('input', { type: 'number', value: String(data.categories.length + 1) });
          panel.appendChild(el('form', {
            class: 'form-grid',
            style: 'margin-bottom:24px;',
            onsubmit: async function (e) {
              e.preventDefault();
              cMsg.innerHTML = '';
              try {
                const res = await runGas('apiAdminSaveCategory', STATE.idToken, {
                  name: cName.value,
                  sort_order: Number(cOrder.value || 99),
                  is_active: true
                });
                cMsg.appendChild(el('div', { class: 'notice', text: res.message }));
                setTimeout(() => window.renderAdminDashboardView(ctx), 600);
              } catch (err) {
                cMsg.appendChild(el('div', { class: 'notice', text: err.message }));
              }
            }
          }, [
            el('div', { class: 'field' }, [el('label', { text: 'Category Name *' }), cName]),
            el('div', { class: 'field' }, [el('label', { text: 'Sort Order' }), cOrder]),
            el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Add Category' })]),
            cMsg
          ]));

          const catActionMsg = el('div', { style: 'margin-bottom:12px;' });
          panel.appendChild(catActionMsg);

          const ul = el('ul', { class: 'simple-list' });
          data.categories.forEach(c => {
            ul.appendChild(el('li', null, [
              el('span', { text: c.name }),
              el('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
                el('span', { class: 'subtle-date', text: 'Order ' + c.sort_order }),
                el('button', {
                  type: 'button',
                  class: 'btn btn-secondary',
                  text: 'Delete Category',
                  onclick: function () {
                    confirmAndRun(
                      'Delete category "' + c.name + '"?',
                      'apiAdminDeleteCategory',
                      c.category_id,
                      catActionMsg
                    );
                  }
                })
              ])
            ]));
          });
          panel.appendChild(ul);
        } else if (activeTab === 'inbox') {
          panel.appendChild(el('h2', { class: 'section-title', text: 'Idea Proposals' }));
          const pUl = el('ul', { class: 'simple-list', style: 'margin-bottom:28px;' });
          data.proposals.forEach(p => {
            pUl.appendChild(el('li', null, [
              el('div', null, [
                el('strong', { text: p.title + ' (' + p.proposal_type + ')' }),
                el('div', {
                  class: 'subtle-date',
                  text: p.proposer_name + ' · ' + p.proposer_email + ' · ' + p.status
                }),
                el('div', { class: 'pick-excerpt', text: p.description })
              ]),
              el('button', {
                type: 'button',
                class: 'btn btn-secondary',
                text: 'Mark Reviewed',
                onclick: async function () {
                  await runGas('apiAdminUpdateProposal', STATE.idToken, p.proposal_id, 'Reviewed', 'Reviewed by admin');
                  window.renderAdminDashboardView(ctx);
                }
              })
            ]));
          });
          panel.appendChild(pUl);

          panel.appendChild(el('h2', { class: 'section-title', text: 'Contact Messages' }));
          const mUl = el('ul', { class: 'simple-list' });
          data.messages.forEach(m => {
            mUl.appendChild(el('li', null, [
              el('div', null, [
                el('strong', { text: m.subject }),
                el('div', {
                  class: 'subtle-date',
                  text: m.sender_name + ' · ' + m.sender_email + ' · ' + m.status
                }),
                el('div', { class: 'pick-excerpt', text: m.message })
              ]),
              m.status !== 'Read'
                ? el('button', {
                    type: 'button',
                    class: 'btn btn-secondary',
                    text: 'Mark Read',
                    onclick: async function () {
                      await runGas('apiAdminUpdateMessage', STATE.idToken, m.message_id, 'Read');
                      window.renderAdminDashboardView(ctx);
                    }
                  })
                : el('span', { class: 'subtle-date', text: 'Read' })
            ]));
          });
          panel.appendChild(mUl);
        } else if (activeTab === 'users') {
          const usrActionMsg = el('div', { style: 'margin-bottom:12px;' });
          panel.appendChild(usrActionMsg);

          const ul = el('ul', { class: 'simple-list' });
          data.users.forEach(u => {
            const actions = [];
            if (u.status === 'deletion_requested') {
              actions.push(el('button', {
                type: 'button',
                class: 'btn btn-secondary',
                text: 'Deactivate Account',
                onclick: async function () {
                  await runGas('apiAdminProcessUserStatus', STATE.idToken, u.user_id, 'deactivated');
                  window.renderAdminDashboardView(ctx);
                }
              }));
            } else {
              actions.push(el('span', { class: 'subtle-date', text: formatSubtleDate(u.created_at) }));
            }

            if (String(u.role || '').toLowerCase() !== 'admin') {
              actions.push(el('button', {
                type: 'button',
                class: 'btn btn-secondary',
                text: 'Remove Contributor',
                onclick: function () {
                  confirmAndRun(
                    'Remove contributor "' + u.display_name + '" (' + u.email + ')?',
                    'apiAdminRemoveContributor',
                    u.user_id,
                    usrActionMsg
                  );
                }
              }));
            }

            ul.appendChild(el('li', null, [
              el('div', null, [
                el('strong', { text: u.display_name + ' (' + u.role + ')' }),
                el('div', {
                  class: 'subtle-date',
                  text: u.email + ' · ' + u.visibility + ' · Status: ' + u.status
                })
              ]),
              el('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;' }, actions)
            ]));
          });
          panel.appendChild(ul);
        } else if (activeTab === 'newsletter') {
          const nMsg = el('div');
          const nSubj = el('input', { type: 'text', required: true, placeholder: 'Dispatch subject line' });
          const nBody = el('textarea', { rows: 6, required: true, placeholder: 'Write your newsletter dispatch...' });

          panel.appendChild(el('form', {
            class: 'form-grid',
            style: 'margin-bottom:28px;',
            onsubmit: async function (e) {
              e.preventDefault();
              nMsg.innerHTML = '';
              nMsg.appendChild(el('div', { class: 'notice', text: 'Sending...' }));
              try {
                const res = await runGas('apiAdminSendNewsletter', STATE.idToken, nSubj.value, nBody.value);
                nMsg.innerHTML = '';
                nMsg.appendChild(el('div', { class: 'notice', text: res.message }));
                nSubj.value = '';
                nBody.value = '';
              } catch (err) {
                nMsg.innerHTML = '';
                nMsg.appendChild(el('div', { class: 'notice', text: err.message }));
              }
            }
          }, [
            el('h2', { class: 'section-title', text: 'Send Newsletter Dispatch' }),
            el('div', { class: 'field' }, [el('label', { text: 'Subject *' }), nSubj]),
            el('div', { class: 'field' }, [el('label', { text: 'Message *' }), nBody]),
            el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Send to Active Subscribers' })]),
            nMsg
          ]));

          panel.appendChild(el('h2', { class: 'section-title', text: 'Page Views by Route' }));
          const aUl = el('ul', { class: 'simple-list' });
          Object.keys(data.analytics.viewsByPath).sort().forEach(p => {
            aUl.appendChild(el('li', null, [
              el('span', { text: p }),
              el('span', { class: 'subtle-date', text: data.analytics.viewsByPath[p] + ' views' })
            ]));
          });
          panel.appendChild(aUl);
        }

        frag.appendChild(panel);
        root.appendChild(frag);
      }

      draw();
    })
    .catch(err => {
      root.innerHTML = '';
      root.appendChild(el('div', { class: 'notice', text: err.message }));
    });
};

function showRejectApplicationModal_(applicantName, onConfirm) {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(28,24,20,0.48);display:flex;align-items:center;justify-content:center;padding:20px;z-index:9998;backdrop-filter:blur(3px);';
  overlay.innerHTML =
    '<div style="background:#fbf8f3;border:1px solid #e6dccf;border-radius:14px;max-width:440px;width:100%;padding:24px 22px;box-shadow:0 18px 48px rgba(0,0,0,0.18);font-family:inherit;">' +
      '<h2 style="margin:0 0 6px;font-size:19px;color:#2b2520;">Reject Application</h2>' +
      '<p style="margin:0 0 14px;font-size:14px;color:#5f554b;">' +
        'Add a note for <strong>' + esc(applicantName) + '</strong> explaining why their application was not approved. This will be sent in their email.' +
      '</p>' +
      '<textarea id="margRejectReason" rows="4" placeholder="Write the reason here..." style="width:100%;box-sizing:border-box;border:1px solid #d6cbbd;border-radius:8px;padding:10px;font-family:inherit;font-size:14px;background:#fff;color:#2b2520;margin-bottom:16px;resize:vertical;"></textarea>' +
      '<div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">' +
        '<button type="button" id="margRejectCancel" style="background:transparent;color:#5f554b;border:1px solid #d6cbbd;border-radius:8px;padding:8px 16px;font-size:14px;cursor:pointer;">Cancel</button>' +
        '<button type="button" id="margRejectConfirm" style="background:#8f3d2e;color:#fff;border:none;border-radius:8px;padding:8px 16px;font-size:14px;font-weight:600;cursor:pointer;">Send Rejection</button>' +
      '</div>' +
    '</div>';

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#margRejectCancel').onclick = close;
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  overlay.querySelector('#margRejectConfirm').onclick = () => {
    const reason = overlay.querySelector('#margRejectReason').value.trim();
    const btn = overlay.querySelector('#margRejectConfirm');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    close();
    if (typeof onConfirm === 'function') onConfirm(reason);
  };
}
