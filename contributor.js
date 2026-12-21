window.renderContributorDashboardView = function (ctx) {
  const { root, el, runGas, STATE, formatSubtleDate } = ctx;
  root.innerHTML = '';
  root.appendChild(el('div', { class: 'notice', text: 'Loading your contributor dashboard...' }));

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

  runGas('apiGetContributorDashboard', STATE.idToken)
    .then(data => {
      root.innerHTML = '';
      const frag = document.createDocumentFragment();
      const userRole = data.profile.role || 'reader';
      const userStatus = data.profile.status || 'active';

      // A. Brand-new Google user: Choose Reader or Contributor
      if (userRole === 'pending_choice' || userStatus === 'pending_choice') {
        const choiceBox = el('section', { class: 'section-block', style: 'max-width:560px;margin:0 auto;' }, [
          el('h1', { class: 'section-title', text: 'Welcome to The Marginalia' }),
          el('p', {
            class: 'section-sub',
            text: 'Your Google account is verified. How would you like to join?'
          })
        ]);
        const formHost = el('div', { style: 'margin-top:16px;' });
        const statusHost = el('div', { style: 'margin-top:12px;' });

        const btnRow = el('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;margin-top:12px;' }, [
          el('button', {
            type: 'button',
            class: 'btn btn-primary',
            text: 'Join as a Reader',
            onclick: function () {
              formHost.innerHTML = '';
              statusHost.innerHTML = '';
              const rName = el('input', { type: 'text', required: true, value: data.profile.display_name || '' });
              formHost.appendChild(el('form', {
                class: 'form-grid',
                onsubmit: async function (e) {
                  e.preventDefault();
                  statusHost.innerHTML = '';
                  try {
                    await runGas('apiSelectReaderRole', STATE.idToken, { display_name: rName.value });
                    window.renderContributorDashboardView(ctx);
                  } catch (err) {
                    statusHost.appendChild(el('div', { class: 'notice', text: err.message }));
                  }
                }
              }, [
                el('div', { class: 'field' }, [el('label', { text: 'Display Name *' }), rName]),
                el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Finish Reader Profile' })])
              ]));
            }
          }),
          el('button', {
            type: 'button',
            class: 'btn btn-secondary',
            text: 'Apply as a Contributor',
            onclick: function () {
              formHost.innerHTML = '';
              statusHost.innerHTML = '';
              const cName = el('input', { type: 'text', required: true, value: data.profile.display_name || '' });
              const cVis = el('select', null, [
                el('option', { value: 'name_only', text: 'Display name only' }),
                el('option', { value: 'name_bio', text: 'Display name and short bio' }),
                el('option', { value: 'full_profile', text: 'Full author profile' })
              ]);
              const cShort = el('textarea', { rows: 2, placeholder: 'Short bio (up to 260 characters)' });
              const cFull = el('textarea', { rows: 4, placeholder: 'Full biography' });
              formHost.appendChild(el('form', {
                class: 'form-grid',
                onsubmit: async function (e) {
                  e.preventDefault();
                  statusHost.innerHTML = '';
                  try {
                    const res = await runGas('apiSubmitContributorApplication', STATE.idToken, {
                      display_name: cName.value,
                      visibility: cVis.value,
                      short_bio: cShort.value,
                      full_bio: cFull.value
                    });
                    showMarginaliaNoticeModal_(
                      'Application Submitted',
                      (res && res.message) || 'You will be notified by email once approved.'
                    );
                    window.renderContributorDashboardView(ctx);
                  } catch (err) {
                    statusHost.appendChild(el('div', { class: 'notice', text: err.message }));
                  }
                }
              }, [
                el('div', { class: 'field' }, [el('label', { text: 'Display Name *' }), cName]),
                el('div', { class: 'field' }, [el('label', { text: 'Public Profile Visibility' }), cVis]),
                el('div', { class: 'field' }, [el('label', { text: 'Short Bio' }), cShort]),
                el('div', { class: 'field' }, [el('label', { text: 'Full Bio' }), cFull]),
                el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Submit for Admin Approval' })])
              ]));
            }
          })
        ]);

        choiceBox.appendChild(btnRow);
        choiceBox.appendChild(formHost);
        choiceBox.appendChild(statusHost);
        frag.appendChild(choiceBox);
        root.appendChild(frag);
        return;
      }

      // B. Contributor waiting for admin approval
      if (userRole === 'contributor' && userStatus === 'pending_approval') {
        frag.appendChild(el('section', { class: 'section-block', style: 'max-width:560px;margin:0 auto;' }, [
          el('h1', { class: 'section-title', text: 'Application Under Review' }),
          el('div', {
            class: 'notice',
            text: 'Your contributor profile has been submitted for admin approval. You can browse The Marginalia in the meantime and will be notified via email once approved.'
          }),
          el('div', { style: 'margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;' }, [
            el('a', { href: '#/', class: 'btn btn-primary', text: 'Browse Journal' }),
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
          ])
        ]));
        root.appendChild(frag);
        return;
      }

      // C. Reader profile view (with option to apply as Contributor)
      if (userRole === 'reader') {
        const readerBox = el('section', { class: 'section-block', style: 'max-width:560px;margin:0 auto;' }, [
          el('h1', { class: 'section-title', text: 'Reader Profile' }),
          el('div', {
            class: 'section-sub',
            text: 'Signed in as ' + data.profile.display_name + ' · ' + data.profile.email
          }),
          el('div', { class: 'notice', style: 'margin-top:14px;' }, [
            el('span', { text: 'You have full reader access to browse and read The Marginalia.' })
          ])
        ]);

        const applyHost = el('div', { style: 'margin-top:16px;' });
        const applyStatus = el('div', { style: 'margin-top:10px;' });

        const actionRow = el('div', { style: 'margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;' }, [
          el('a', { href: '#/', class: 'btn btn-primary', text: 'Browse Journal' }),
          el('button', {
            type: 'button',
            class: 'btn btn-secondary',
            text: 'Apply to Contribute',
            onclick: function () {
              applyHost.innerHTML = '';
              applyStatus.innerHTML = '';
              const bioInput = el('textarea', {
                rows: 3,
                placeholder: 'Tell the editors a little about yourself or what you would like to contribute (optional)'
              });
              applyHost.appendChild(el('form', {
                class: 'form-grid',
                onsubmit: async function (e) {
                  e.preventDefault();
                  applyStatus.innerHTML = '';
                  try {
                    const res = await runGas('apiApplyToBeContributor', STATE.idToken, bioInput.value);
                    showMarginaliaNoticeModal_(
                      'Application Submitted',
                      (res && res.message) || 'Your contributor application has been sent for review.'
                    );
                    window.renderContributorDashboardView(ctx);
                  } catch (err) {
                    applyStatus.appendChild(el('div', { class: 'notice', text: err.message }));
                  }
                }
              }, [
                el('div', { class: 'field' }, [el('label', { text: 'Short Note / Bio' }), bioInput]),
                el('div', null, [
                  el('button', { type: 'submit', class: 'btn btn-primary', text: 'Submit Application' })
                ])
              ]));
            }
          }),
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
        ]);

        readerBox.appendChild(actionRow);
        readerBox.appendChild(applyHost);
        readerBox.appendChild(applyStatus);
        frag.appendChild(readerBox);
        root.appendChild(frag);
        return;
      }

      // Header (Approved Contributor / Admin Dashboard)
      frag.appendChild(el('div', { class: 'section-header' }, [
        el('div', null, [
          el('h1', { class: 'section-title', text: 'Contributor Dashboard' }),
          el('div', {
            class: 'section-sub',
            text: 'Signed in as ' + data.profile.display_name + ' · ' + data.profile.email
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

      // 1. Notifications Centre
      const unreadCount = (data.notifications || []).filter(n => !n.is_read).length;
      const notifSec = el('section', { class: 'section-block' }, [
        el('h2', {
          class: 'section-title',
          text: 'Notifications' + (unreadCount ? ' (' + unreadCount + ' unread)' : '')
        })
      ]);
      if (!data.notifications || !data.notifications.length) {
        notifSec.appendChild(el('p', { class: 'section-sub', text: 'No notifications yet.' }));
      } else {
        const ul = el('ul', { class: 'simple-list' });
        data.notifications.forEach(n => {
          ul.appendChild(el('li', null, [
            el('div', null, [
              el('strong', { text: n.title + ' ' }),
              el('span', { class: 'subtle-date', text: formatSubtleDate(n.created_at) }),
              el('div', { class: 'pick-excerpt', style: 'margin:4px 0 0;', text: n.message })
            ]),
            !n.is_read
              ? el('button', {
                  type: 'button',
                  class: 'btn btn-secondary',
                  text: 'Mark read',
                  onclick: async function () {
                    await runGas('apiMarkNotificationRead', STATE.idToken, n.notification_id);
                    window.renderContributorDashboardView(ctx);
                  }
                })
              : el('span', { class: 'subtle-date', text: 'Read' })
          ]));
        });
        notifSec.appendChild(ul);
      }
      frag.appendChild(notifSec);

      // 2. Submission Form (Enforces 1 active submission rule)
      const subSec = el('section', { class: 'section-block' }, [
        el('h2', { class: 'section-title', text: 'Submit Creative Work' })
      ]);
      if (data.hasActiveSubmission && data.activeSubmission) {
        subSec.appendChild(el('div', { class: 'notice' }, [
          el('strong', { text: 'Active submission locked: ' }),
          el('span', {
            text:
              '"' + data.activeSubmission.title + '" is currently ' + data.activeSubmission.status +
              '. Only one active submission is allowed at a time, and submissions cannot be edited after submitting. Contact the admin for corrections.'
          })
        ]));
      } else {
        const subStatus = el('div');
        const titleI = el('input', { type: 'text', required: true });
        const catS = el('select', { required: true }, (data.categories || []).map(c =>
          el('option', { value: c.category_id, text: c.name })
        ));
        const attrI = el('input', { type: 'text', value: data.profile.display_name });
        const shortI = el('textarea', {
          rows: 2,
          required: true,
          placeholder: 'Brief description for editorial review'
        });
        const bodyI = el('textarea', {
          rows: 7,
          placeholder: 'Paste your written work here (or upload a file below)'
        });
        const kwI = el('input', {
          type: 'text',
          placeholder: 'e.g. poetry, memory, urban, philosophy'
        });
        const notesI = el('textarea', {
          rows: 2,
          placeholder: 'Any additional notes for the editor'
        });
        const fileI = el('input', {
          type: 'file',
          accept: 'image/*,audio/*,application/pdf,text/*'
        });

        const subForm = el('form', {
          class: 'form-grid',
          onsubmit: async function (e) {
            e.preventDefault();
            subStatus.innerHTML = '';
            subStatus.appendChild(el('div', { class: 'notice', text: 'Submitting...' }));
            try {
              const payload = {
                title: titleI.value,
                category_id: catS.value,
                attribution_name: attrI.value,
                short_description: shortI.value,
                content_text: bodyI.value,
                keywords: kwI.value,
                additional_notes: notesI.value
              };
              const f = fileI.files && fileI.files[0];
              if (f) {
                const b64 = await fileToBase64(f);
                payload.fileBase64 = b64;
                payload.fileMimeType = f.type || 'application/octet-stream';
              }
              const res = await runGas('apiCreateSubmission', STATE.idToken, payload);
              subStatus.innerHTML = '';
              subStatus.appendChild(el('div', { class: 'notice', text: res.message }));
              setTimeout(() => window.renderContributorDashboardView(ctx), 1000);
            } catch (err) {
              subStatus.innerHTML = '';
              subStatus.appendChild(el('div', { class: 'notice', text: err.message }));
            }
          }
        }, [
          el('div', { class: 'field' }, [el('label', { text: 'Title *' }), titleI]),
          el('div', { class: 'field' }, [el('label', { text: 'Category *' }), catS]),
          el('div', { class: 'field' }, [el('label', { text: 'Contributor Attribution' }), attrI]),
          el('div', { class: 'field' }, [el('label', { text: 'Short Description *' }), shortI]),
          el('div', { class: 'field' }, [el('label', { text: 'Written Work' }), bodyI]),
          el('div', {
            class: 'field'
          }, [el('label', { text: 'Upload File (Image, Audio, PDF, or Text)' }), fileI]),
          el('div', { class: 'field' }, [el('label', { text: 'Keywords' }), kwI]),
          el('div', { class: 'field' }, [el('label', { text: 'Additional Notes' }), notesI]),
          el('div', null, [
            el('button', { type: 'submit', class: 'btn btn-primary', text: 'Submit for Review' })
          ]),
          subStatus
        ]);
        subSec.appendChild(subForm);
      }
      frag.appendChild(subSec);

      // 3. Submission Status Tracker
      const histSec = el('section', { class: 'section-block' }, [
        el('h2', { class: 'section-title', text: 'Submission Tracker' })
      ]);
      if (!data.history || !data.history.length) {
        histSec.appendChild(el('p', { class: 'section-sub', text: 'You have not submitted any work yet.' }));
      } else {
        const ul = el('ul', { class: 'simple-list' });
        data.history.forEach(h => {
          ul.appendChild(el('li', null, [
            el('div', null, [
              el('strong', { text: h.title }),
              el('div', {
                class: 'subtle-date',
                text: h.category_name + ' · ' + formatSubtleDate(h.created_at)
              }),
              h.editorial_notes
                ? el('div', {
                    class: 'pick-excerpt',
                    text: 'Editorial note: ' + h.editorial_notes
                  })
                : null
            ]),
            el('span', { class: 'pick-cat', text: h.status })
          ]));
        });
        histSec.appendChild(ul);
      }
      frag.appendChild(histSec);

      // 4. Published Portfolio
      const portSec = el('section', { class: 'section-block' }, [
        el('h2', { class: 'section-title', text: 'Published Portfolio' })
      ]);
      if (!data.publishedWorks || !data.publishedWorks.length) {
        portSec.appendChild(el('p', {
          class: 'section-sub',
          text: 'Your approved & published works will appear here.'
        }));
      } else {
        const ul = el('ul', { class: 'simple-list' });
        data.publishedWorks.forEach(w => {
          ul.appendChild(el('li', null, [
            el('a', {
              href: '#/article/' + encodeURIComponent(w.slug),
              'data-route': '/article/' + w.slug,
              text: w.title
            }),
            el('span', {
              class: 'subtle-date',
              text: w.category_name + ' · ' + formatSubtleDate(w.published_at)
            })
          ]));
        });
        portSec.appendChild(ul);
      }
      frag.appendChild(portSec);

      // 5. Profile & Visibility Settings
      const profSec = el('section', { class: 'section-block' }, [
        el('h2', { class: 'section-title', text: 'Profile & Visibility' })
      ]);
      const pStatus = el('div');
      const pName = el('input', { type: 'text', required: true, value: data.profile.display_name });
      const pVis = el('select', null, [
        el('option', { value: 'name_only', text: 'Display name only' }),
        el('option', { value: 'name_bio', text: 'Display name and short bio' }),
        el('option', { value: 'full_profile', text: 'Full author profile with photo, bio & published work' })
      ]);
      pVis.value = data.profile.visibility || 'name_only';
      const pShort = el('textarea', {
        rows: 2,
        placeholder: 'Short bio (up to 260 characters)'
      });
      pShort.value = data.profile.short_bio || '';
      const pFull = el('textarea', {
        rows: 4,
        placeholder: 'Full biography for full author profile'
      });
      pFull.value = data.profile.full_bio || '';
      const pPhoto = el('input', { type: 'file', accept: 'image/*' });

      const profForm = el('form', {
        class: 'form-grid',
        onsubmit: async function (e) {
          e.preventDefault();
          pStatus.innerHTML = '';
          try {
            const payload = {
              display_name: pName.value,
              visibility: pVis.value,
              short_bio: pShort.value,
              full_bio: pFull.value
            };
            const f = pPhoto.files && pPhoto.files[0];
            if (f) {
              payload.photoBase64 = await fileToBase64(f);
              payload.photoMimeType = f.type || 'image/jpeg';
            }
            const res = await runGas('apiUpdateContributorProfile', STATE.idToken, payload);
            pStatus.appendChild(el('div', { class: 'notice', text: res.message }));
          } catch (err) {
            pStatus.appendChild(el('div', { class: 'notice', text: err.message }));
          }
        }
      }, [
        el('div', { class: 'field' }, [el('label', { text: 'Display Name *' }), pName]),
        el('div', { class: 'field' }, [el('label', { text: 'Public Profile Visibility' }), pVis]),
        el('div', { class: 'field' }, [el('label', { text: 'Short Bio' }), pShort]),
        el('div', { class: 'field' }, [el('label', { text: 'Full Bio' }), pFull]),
        el('div', { class: 'field' }, [el('label', { text: 'Profile Photograph' }), pPhoto]),
        el('div', null, [el('button', { type: 'submit', class: 'btn btn-primary', text: 'Save Profile' })]),
        pStatus
      ]);
      profSec.appendChild(profForm);
      frag.appendChild(profSec);

      // 6. Account Deletion Request
      const delSec = el('section', { class: 'section-block' }, [
        el('h2', { class: 'section-title', text: 'Account Deletion' }),
        data.profile.status === 'deletion_requested'
          ? el('div', {
              class: 'notice',
              text: 'Your account deletion request is pending admin review.'
            })
          : el('div', null, [
              el('p', {
                class: 'section-sub',
                text: 'Account deletions are reviewed and processed by the admin.'
              }),
              el('button', {
                type: 'button',
                class: 'btn btn-secondary',
                text: 'Request Account Deletion',
                onclick: function () {
                  showMarginaliaDeleteConfirm_(async () => {
                    try {
                      const res = await runGas('apiRequestAccountDeletion', STATE.idToken);
                      showMarginaliaNoticeModal_(
                        'Request Received',
                        (res && res.message) || 'Your account deletion request has been submitted for admin review.'
                      );
                      window.renderContributorDashboardView(ctx);
                    } catch (err) {
                      showMarginaliaNoticeModal_(
                        'Could Not Submit Request',
                        (err && err.message) || 'Something went wrong. Please try again.'
                      );
                    }
                  });
                }
              })
            ])
      ]);
      frag.appendChild(delSec);

      root.appendChild(frag);
      maybeShowWelcomeConfetti_(data.profile);
    })
    .catch(err => {
      root.innerHTML = '';
      root.appendChild(el('div', { class: 'notice', text: err.message }));
    });
};

function showMarginaliaDeleteConfirm_(onConfirm) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(28,24,20,0.48);display:flex;align-items:center;justify-content:center;padding:20px;z-index:9998;backdrop-filter:blur(3px);';
  overlay.innerHTML =
    '<div style="background:#fbf8f3;border:1px solid #e6dccf;border-radius:14px;max-width:420px;width:100%;padding:26px 24px;text-align:center;box-shadow:0 18px 48px rgba(0,0,0,0.18);font-family:inherit;">' +
      '<h2 style="margin:0 0 8px;font-size:20px;color:#2b2520;">Request Account Deletion?</h2>' +
      '<p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#5f554b;">' +
        'Your request will be sent to The Marginalia editorial desk for review. You can keep using your account until it is processed.' +
      '</p>' +
      '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">' +
        '<button type="button" id="margDelCancel" style="background:transparent;color:#5f554b;border:1px solid #d6cbbd;border-radius:8px;padding:9px 18px;font-size:14px;font-weight:500;cursor:pointer;">Cancel</button>' +
        '<button type="button" id="margDelConfirm" style="background:#8f3d2e;color:#fff;border:none;border-radius:8px;padding:9px 18px;font-size:14px;font-weight:600;cursor:pointer;">Yes, Request Deletion</button>' +
      '</div>' +
    '</div>';

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#margDelCancel').onclick = close;
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  overlay.querySelector('#margDelConfirm').onclick = () => {
    const btn = overlay.querySelector('#margDelConfirm');
    btn.disabled = true;
    btn.textContent = 'Submitting...';
    close();
    if (typeof onConfirm === 'function') onConfirm();
  };
}

function showMarginaliaNoticeModal_(title, message) {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(28,24,20,0.48);display:flex;align-items:center;justify-content:center;padding:20px;z-index:9998;backdrop-filter:blur(3px);';
  overlay.innerHTML =
    '<div style="background:#fbf8f3;border:1px solid #e6dccf;border-radius:14px;max-width:400px;width:100%;padding:24px 22px;text-align:center;box-shadow:0 18px 48px rgba(0,0,0,0.18);font-family:inherit;">' +
      '<h2 style="margin:0 0 8px;font-size:19px;color:#2b2520;">' + esc(title) + '</h2>' +
      '<p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:#5f554b;">' + esc(message) + '</p>' +
      '<button type="button" id="margNoticeOk" style="background:#7a5c3e;color:#fff;border:none;border-radius:8px;padding:9px 22px;font-size:14px;font-weight:600;cursor:pointer;">Done</button>' +
    '</div>';

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#margNoticeOk').onclick = close;
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
}

function maybeShowWelcomeConfetti_(profile) {
  if (!profile || !profile.user_id) return;
  const key = 'marginalia_welcome_confetti_' + profile.user_id;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, '1');

  const colors = ['#7a5c3e', '#8f3d2e', '#c89b3c', '#5b7a68', '#d6cbbd'];
  const container = document.createElement('div');
  container.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9999;';
  document.body.appendChild(container);

  for (let i = 0; i < 90; i++) {
    const p = document.createElement('span');
    const size = 6 + Math.random() * 6;
    const left = Math.random() * 100;
    const delay = Math.random() * 0.4;
    const dur = 1.8 + Math.random() * 1.4;
    const rot = (Math.random() - 0.5) * 720;
    p.style.cssText =
      'position:absolute;top:-16px;left:' + left + '%;width:' + size + 'px;height:' + (size * 0.6) + 'px;' +
      'background:' + colors[i % colors.length] + ';border-radius:2px;opacity:0.95;' +
      'transform:rotate(' + rot + 'deg);' +
      'transition:transform ' + dur + 's cubic-bezier(.16,.8,.32,1) ' + delay + 's, top ' + dur + 's ease-in ' + delay + 's, opacity 0.6s ease ' + (delay + dur - 0.6) + 's;';
    container.appendChild(p);
    requestAnimationFrame(() => {
      p.style.top = (100 + Math.random() * 20) + '%';
      p.style.transform = 'translateX(' + ((Math.random() - 0.5) * 140) + 'px) rotate(' + (rot + 360) + 'deg)';
      p.style.opacity = '0';
    });
  }

  setTimeout(() => container.remove(), 3800);
}
