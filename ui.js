/**
 * ui.js
 * User Interface Controller & Renderer
 * Handles the 4-column category grid, top-nav quick access bar, theme side-panel with click-outside dismissal,
 * keyboard shortcuts (Ctrl+A, Ctrl+F, Esc), and modal dialogs.
 */

(function (window) {
  'use strict';

  const $ = id => document.getElementById(id);

  const CURATED_FONTS = [
    { id: 'newsreader', name: 'Newsreader', family: "'Newsreader', Georgia, serif", style: 'italic' },
    { id: 'playfair', name: 'Playfair Display', family: "'Playfair Display', 'Times New Roman', serif", style: 'normal' },
    { id: 'lora', name: 'Lora', family: "'Lora', Cambria, Georgia, serif", style: 'normal' },
    { id: 'merriweather', name: 'Merriweather', family: "'Merriweather', Constantia, Georgia, serif", style: 'normal' },
    { id: 'cinzel', name: 'Cinzel', family: "'Cinzel', 'Palatino Linotype', Palatino, serif", style: 'normal' },
    { id: 'inter', name: 'Inter', family: "'Inter', 'Segoe UI', system-ui, sans-serif", style: 'normal' },
    { id: 'roboto', name: 'Roboto', family: "'Roboto', Arial, sans-serif", style: 'normal' },
    { id: 'outfit', name: 'Outfit', family: "'Outfit', 'Trebuchet MS', sans-serif", style: 'normal' },
    { id: 'plus-jakarta', name: 'Plus Jakarta Sans', family: "'Plus Jakarta Sans', Verdana, sans-serif", style: 'normal' },
    { id: 'space-grotesk', name: 'Space Grotesk', family: "'Space Grotesk', Tahoma, sans-serif", style: 'normal' },
    { id: 'fira-code', name: 'Fira Code', family: "'Fira Code', Consolas, monospace", style: 'normal' },
    { id: 'caveat', name: 'Caveat', family: "'Caveat', 'Segoe Print', cursive", style: 'normal' }
  ];

  const CURATED_FONT_QUERIES = {
    newsreader: 'Newsreader:ital,opsz,wght@1,6..72,400..700',
    playfair: 'Playfair+Display:ital,wght@0,600;1,600',
    lora: 'Lora:ital,wght@0,500;1,500',
    merriweather: 'Merriweather:ital,wght@0,400;1,400',
    cinzel: 'Cinzel:wght@600',
    inter: 'Inter:wght@400;600',
    roboto: 'Roboto:wght@400;500',
    outfit: 'Outfit:wght@500',
    'plus-jakarta': 'Plus+Jakarta+Sans:wght@500;700',
    'space-grotesk': 'Space+Grotesk:wght@500;700',
    'fira-code': 'Fira+Code:wght@500',
    caveat: 'Caveat:wght@600'
  };

  function loadCuratedFontsInBackground(activeId) {
    if (document.getElementById('curated-fonts-stylesheet')) return;
    const families = Object.entries(CURATED_FONT_QUERIES)
      .filter(([id]) => id !== activeId)
      .map(([, query]) => 'family=' + query);
    if (!families.length) return;
    const link = document.createElement('link');
    link.id = 'curated-fonts-stylesheet';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?' + families.join('&') + '&display=swap';
    document.head.append(link);
  }

  function loadWallpaperThumbnails(panel) {
    panel.querySelectorAll('.theme-card-btn[data-thumb]').forEach(button => {
      if (!button.style.backgroundImage && button.dataset.thumb) {
        button.style.backgroundImage = 'url("' + button.dataset.thumb.replace(/["\\]/g, '\\$&') + '")';
      }
    });
  }


  const GLOBAL_FONT_KEY = 'websiteOrganizerFontPreference';
  const IMPORTED_FONTS_KEY = 'websiteOrganizerCustomImportedFontsV1';
  const NAME_FONTS_KEY = 'websiteOrganizerNameFontsV1';
  const SEARCH_HISTORY_KEY = 'websiteOrganizerSearchHistoryV1';
  const APPEARANCE_KEY = 'websiteOrganizerAppearanceV1';
  const CAT_ACCENTS = ['#aaf3df', '#7dd3fc', '#fde68a', '#e8b5ff', '#fca5a5', '#86efac'];
  const FONT_NAME_PATTERN = /^[\p{L}\p{M}\p{N} .&-]{1,100}$/u;

  const FONT_NAME_WORDS = new Map([
    ['b612', 'B612'], ['biz', 'BIZ'], ['dm', 'DM'], ['ibm', 'IBM'],
    ['itc', 'ITC'], ['jetbrains', 'JetBrains'], ['lcd', 'LCD'], ['lxgw', 'LXGW'],
    ['ofl', 'OFL'], ['pt', 'PT'],
    ['stix', 'STIX'], ['ud', 'UD'], ['vt323', 'VT323'], ['zcool', 'ZCOOL']
  ]);

  let availableFonts = [...CURATED_FONTS];
  let activeFontId = CURATED_FONTS[0].id;
  let nameFonts = {};
  const importedFontLoads = new Map();

  function readFontSetting(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function formatFontName(input) {
    return input.trim().replace(/\s+/g, ' ').replace(/[\p{L}\p{M}\p{N}]+/gu, word => {
      const lower = word.toLowerCase();
      const preferred = FONT_NAME_WORDS.get(lower);
      if (preferred) return preferred;
      if (word !== lower && word !== word.toUpperCase()) return word;
      return lower.replace(/^\p{L}/u, letter => letter.toUpperCase());
    });
  }

  function importedFont(name) {
    return { id: 'import:' + name.toLowerCase(), name, family: '"' + name + '", sans-serif', style: 'normal' };
  }

  async function loadGoogleFont(font) {
    const family = encodeURIComponent(font.name).replace(/%20/g, '+');
    let stylesheetUrl;
    // Single-weight families can reject the multi-weight request.
    for (const weights of [':wght@400;500;600;700', '']) {
      const url = 'https://fonts.googleapis.com/css2?family=' + family + weights + '&display=swap';
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (response.status === 400 || response.status === 404) continue;
        if (!response.ok) throw new Error();
        if (/@font-face\s*\{/i.test(await response.text())) {
          stylesheetUrl = url;
          break;
        }
      } catch {
        throw new Error('Could not reach Google Fonts. Check your connection and try again.');
      }
    }
    if (!stylesheetUrl) {
      throw new Error('Font not found on Google Fonts. Check spelling.');
    }

    const existing = Array.from(document.head.querySelectorAll('link[rel="stylesheet"]'))
      .find(link => link.href === stylesheetUrl);
    const link = existing || document.createElement('link');
    let timeout;
    let onLoad;
    let onError;
    try {
      const ready = link.sheet ? Promise.resolve() : new Promise((resolve, reject) => {
        onLoad = resolve;
        onError = reject;
        link.addEventListener('load', onLoad, { once: true });
        link.addEventListener('error', onError, { once: true });
      });
      if (!existing) {
        link.rel = 'stylesheet';
        link.crossOrigin = 'anonymous';
        link.href = stylesheetUrl;
        document.head.append(link);
      }

      const faces = await Promise.race([
        ready.then(() => document.fonts.load('16px "' + font.name + '"')),
        new Promise((_, reject) => { timeout = setTimeout(reject, 8000); })
      ]);
      if (!faces.some(face => face.status === 'loaded')) throw new Error();
    } catch {
      if (!existing) link.remove();
      throw new Error('Google Fonts found this family, but the font could not download. Try again.');
    } finally {
      clearTimeout(timeout);
      if (onLoad) link.removeEventListener('load', onLoad);
      if (onError) link.removeEventListener('error', onError);
    }
  }

  function ensureImportedFont(font) {
    if (!font.id.startsWith('import:')) return Promise.resolve();
    if (!importedFontLoads.has(font.id)) {
      const load = loadGoogleFont(font).catch(error => {
        importedFontLoads.delete(font.id);
        throw error;
      });
      importedFontLoads.set(font.id, load);
    }
    return importedFontLoads.get(font.id);
  }

  // State
  let openCategoryIds = new Set();
  let searchAutoOpenIds = new Set();
  let editMode = false;
  let editingCategoryId = null;
  let renamingCategoryId = null;
  let editingLink = null;
  let draftCategoryActive = false;
  let linkFormCategoryId = null;
  let formError = '';
  let editLinkFormError = '';
  let activeDialogLink = null;
  let pendingUnsavedSite = null;
  let undoAction = null;
  let undoTimer = null;
  let lastColumnCount = 4;
  let categoryDrag = null;
  let linkDrag = null;
  const linkRows = new WeakMap();
  const categoryCards = new WeakMap();
  const modalFocusTargets = new WeakMap();

  function clearInlineEditing() {
    editingCategoryId = null;
    renamingCategoryId = null;
    editingLink = null;
    linkFormCategoryId = null;
    draftCategoryActive = false;
    formError = '';
    editLinkFormError = '';
  }

  function restoreModalFocus(modal) {
    const saved = modalFocusTargets.get(modal);
    modalFocusTargets.delete(modal);
    requestAnimationFrame(() => {
      let trigger = saved?.trigger;
      if (!trigger?.isConnected || trigger.closest('[hidden]')) trigger = saved?.fallback?.();
      if (!trigger?.isConnected || typeof trigger.focus !== 'function') return;
      if (!trigger.isConnected) return;
      try { trigger.focus({ preventScroll: true }); } catch { trigger.focus(); }
    });
  }

  const UI = {

    rememberModalTrigger(modal, trigger = document.activeElement, fallback = null) {
      if (modal && trigger && typeof trigger.focus === 'function') {
        modalFocusTargets.set(modal, { trigger, fallback });
      }
    },

    closeModal(modal) {
      if (!modal) return;
      if (modal.tagName === 'DIALOG') {
        if (modal.open) modal.close();
        else restoreModalFocus(modal);
        return;
      }
      modal.hidden = true;
      restoreModalFocus(modal);
    },
    
    // ── Favicon 3-Source Fallback (Section 4) ─────────────────────────

    getCleanRootHost(url) {
      if (!url) return '';
      try {
        const formatted = /^https?:\/\//i.test(url) ? url : 'https://' + url;
        const u = new URL(formatted);
        return u.hostname.replace(/^www\./i, '');
      } catch (e) {
        return '';
      }
    },

   loadFaviconWithFallback(imgEl, rawUrl, onAllFailed) {
      if (!rawUrl) {
        if (typeof onAllFailed === 'function') onAllFailed();
        return;
      }

      let fullHost = '';
      let rootHost = '';
      try {
        const formatted = /^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl;
        const u = new URL(formatted);
        fullHost = u.hostname;
        rootHost = u.hostname.replace(/^www\./i, '');
      } catch (e) {
        if (typeof onAllFailed === 'function') onAllFailed();
        return;
      }

      const sources = [
        `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${encodeURIComponent(fullHost)}&size=64`,
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(fullHost)}&sz=64`,
        `https://icons.duckduckgo.com/ip3/${encodeURIComponent(fullHost)}.ico`,
        `https://icons.duckduckgo.com/ip3/${encodeURIComponent(rootHost)}.ico`,
        `https://${fullHost}/favicon.ico`
      ];

      let sourceIndex = 0;

      const tryNext = () => {
        sourceIndex++;
        if (sourceIndex < sources.length) {
          imgEl.src = sources[sourceIndex];
        } else {
          imgEl.onerror = null;
          imgEl.onload = null;
          if (typeof onAllFailed === 'function') onAllFailed();
        }
      };

      imgEl.onerror = tryNext;

      // Catch generic 16x16 default globe placeholders from Google/gstatic
      imgEl.onload = () => {
        if (sourceIndex < 2 && imgEl.naturalWidth > 0 && imgEl.naturalWidth <= 16) {
          tryNext();
        }
      };

      imgEl.src = sources[0];
    },

    // ── Text Font Picker (Section 4) ──────────────────────────────────

    initFontPicker() {
      const picker = $('fontPickerBtn');
      const dropdown = $('fontDropdownList');
      const importDialog = $('importFontDialog');
      const customDialog = $('customFontDialog');
      const input = $('importFontName');
      const status = $('importFontStatus');
      const importForm = $('importFontForm');

      const saved = readFontSetting(IMPORTED_FONTS_KEY, []);
      if (Array.isArray(saved)) {
        for (const savedName of saved) {
          if (typeof savedName !== 'string') continue;
          const name = formatFontName(savedName);
          if (!FONT_NAME_PATTERN.test(name)) continue;
          if (availableFonts.some(font => font.name.toLowerCase() === name.toLowerCase())) continue;
          const font = importedFont(name);
          availableFonts.push(font);
        }
      }

      const closeDropdown = () => {
        dropdown.hidden = true;
        picker.setAttribute('aria-expanded', 'false');
      };

      const importButton = document.createElement('button');
      importButton.type = 'button';
      importButton.className = 'font-panel-button font-import-button';
      importButton.textContent = 'Import Font';
      importButton.addEventListener('click', () => {
        closeDropdown();
        if (!importForm.querySelector('[type="submit"]').disabled) {
          importForm.reset();
          status.hidden = true;
        }
        picker.focus();
        this.rememberModalTrigger(importDialog, importButton, () => picker);
        importDialog.showModal();
      });

      const renderOptions = () => {
        const options = availableFonts.map(font => {
          const option = document.createElement('button');
          option.type = 'button';
          option.className = 'font-option-btn';
          option.dataset.fontId = font.id;

          const name = document.createElement('span');
          name.className = 'font-option-name';
          name.textContent = font.name;
          const sample = document.createElement('span');
          sample.className = 'font-option-sample';
          sample.textContent = 'Website Organizer';
          sample.style.fontFamily = font.family;
          sample.style.fontStyle = font.style;

          option.append(name, sample);
          option.classList.toggle('active', font.id === activeFontId);
          option.addEventListener('click', async () => {
            closeDropdown();
            picker.focus();
            try {
              if (font.id.startsWith('import:')) await ensureImportedFont(font);
              this.applyFont(font.id);
            } catch (error) {
              this.showToast(font.name + ': ' + error.message);
            }
          });
          return option;
        });
        dropdown.replaceChildren(...options, importButton);
      };

      picker.addEventListener('click', () => {
        dropdown.hidden = !dropdown.hidden;
        picker.setAttribute('aria-expanded', String(!dropdown.hidden));
      });
      document.addEventListener('click', e => {
        if (!picker.contains(e.target) && !dropdown.contains(e.target)) closeDropdown();
      });

      for (const dialog of [importDialog, customDialog]) {
        dialog.querySelector('.dialog-close-btn').addEventListener('click', () => dialog.close());
        dialog.addEventListener('close', () => restoreModalFocus(dialog));
      }

      importForm.addEventListener('submit', async e => {
        e.preventDefault();
        const name = formatFontName(input.value);
        status.hidden = false;
        if (!FONT_NAME_PATTERN.test(name)) {
          status.textContent = 'Enter a valid Google Fonts family name.';
          return;
        }
        const existing = availableFonts.find(font => font.name.toLowerCase() === name.toLowerCase());
        const submit = importForm.querySelector('[type="submit"]');
        const font = existing || importedFont(name);
        submit.disabled = true;
        status.textContent = 'Loading font…';
        try {
          await ensureImportedFont(font);
          let message = font.name + ' is already in your font list.';
          if (!existing) {
            availableFonts.push(font);
            renderOptions();
            message = font.name + ' added to your font list.';
            try {
              const names = availableFonts.filter(entry => entry.id.startsWith('import:')).map(entry => entry.name);
              localStorage.setItem(IMPORTED_FONTS_KEY, JSON.stringify(names));
            } catch {
              message = 'Font added for this session. Browser storage is unavailable.';
            }
          }
          this.applyFont(font.id);
          importDialog.close();
          this.showToast(message);
        } catch (error) {
          status.textContent = error.message;
        } finally {
          submit.disabled = false;
        }
      });

      const websiteSelect = $('websiteNameFont');
      const categorySelect = $('categoryNameFont');
      const customForm = $('customFontForm');
      const customStatus = $('customFontStatus');
      const customSubmit = customForm.querySelector('[type="submit"]');
      let customRequest = 0;
      $('customFontBtn').addEventListener('click', () => {
        customRequest++;
        customStatus.hidden = true;
        customSubmit.disabled = false;
        for (const [key, select] of [['website', websiteSelect], ['category', categorySelect]]) {
          select.disabled = false;
          select.replaceChildren(new Option('Use global font', ''),
            ...availableFonts.map(font => new Option(font.name, font.id)));
          select.value = availableFonts.some(font => font.id === nameFonts[key]) ? nameFonts[key] : '';
        }
        this.rememberModalTrigger(customDialog, $('customFontBtn'), () => picker);
        customDialog.showModal();
      });
      customForm.addEventListener('submit', async e => {
        e.preventDefault();
        if (customSubmit.disabled) return;
        const nextFonts = { website: websiteSelect.value, category: categorySelect.value };
        const imported = availableFonts.filter(font => font.id.startsWith('import:') &&
          (font.id === nextFonts.website || font.id === nextFonts.category));

        if (imported.length) {
          const request = ++customRequest;
          customStatus.hidden = false;
          customStatus.textContent = 'Loading selected fonts…';
          customSubmit.disabled = websiteSelect.disabled = categorySelect.disabled = true;
          try {
            await Promise.all(imported.map(async font => {
              try {
                await ensureImportedFont(font);
              } catch (error) {
                throw new Error(font.name + ': ' + error.message);
              }
            }));
          } catch (error) {
            if (request === customRequest && customDialog.open) customStatus.textContent = error.message;
            return;
          } finally {
            if (request === customRequest) {
              customSubmit.disabled = websiteSelect.disabled = categorySelect.disabled = false;
            }
          }
          if (request !== customRequest || !customDialog.open) return;
        }

        nameFonts = nextFonts;
        this.applyNameFonts();
        customDialog.close();
        try {
          localStorage.setItem(NAME_FONTS_KEY, JSON.stringify(nameFonts));
        } catch {
          this.showToast('Font choices applied for this session. Browser storage is unavailable.');
        }
      });

      let savedFontId;
      try { savedFontId = localStorage.getItem(GLOBAL_FONT_KEY); } catch {}
      this.applyFont(savedFontId);
      renderOptions();
      nameFonts = readFontSetting(NAME_FONTS_KEY, {});
      this.applyNameFonts();
      for (const id of new Set([activeFontId, nameFonts.website, nameFonts.category])) {
        const font = availableFonts.find(entry => entry.id === id);
        if (font?.id.startsWith('import:')) ensureImportedFont(font).catch(() => {});
      }
    },

    applyFont(fontId) {
      const font = availableFonts.find(entry => entry.id === fontId) || CURATED_FONTS[0];
      activeFontId = font.id;
      const style = document.documentElement.style;
      style.setProperty('--app-font-family', font.family);
      style.setProperty('--app-font-style', font.style);

      $('fontPickerActiveName').textContent = font.name;
      $('fontPickerBtn').title = font.name;
      const preview = $('fontPickerPreview');
      preview.style.fontFamily = font.family;
      preview.style.fontStyle = font.style;

      $('fontDropdownList').querySelectorAll('.font-option-btn').forEach(button => {
        button.classList.toggle('active', button.dataset.fontId === font.id);
      });
      try { localStorage.setItem(GLOBAL_FONT_KEY, font.id); } catch {}
    },

    applyNameFonts() {
      const style = document.documentElement.style;
      for (const key of ['website', 'category']) {
        const font = availableFonts.find(entry => entry.id === nameFonts[key]);
        if (font) {
          style.setProperty('--' + key + '-font-family', font.family);
          style.setProperty('--' + key + '-font-style', font.style);
        } else {
          style.removeProperty('--' + key + '-font-family');
          style.removeProperty('--' + key + '-font-style');
        }
      }
    },

    init() {
      this.bindThemePanel();
      this.bindShortcuts();
      this.bindSystemModals();
      this.initFontPicker();
      this.bindActionMenu();
      this.bindSearch();
      this.bindPasteQuickSave();
      this.bindPanelResizer();
      this.bindCategoryReorder();
      this.bindLinkReorder();
      let resizeTimer;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (this.getColumnCount() !== lastColumnCount) this.render();
        }, 120);
      });
    },

    // ── Toast & Undo Notifications ──────────────────────────────────

    showToast(message) {
      const toast = $('undoToast');
      const msg = $('undoMessage');
      const undoBtn = $('undoButton');
      if (!toast || !msg) return;

      clearTimeout(undoTimer);
      undoAction = null;
      msg.textContent = message;
      if (undoBtn) undoBtn.hidden = true;
      toast.hidden = false;

      undoTimer = setTimeout(() => {
        toast.hidden = true;
      }, 3500);
    },

    showUndo(message, action) {
      const toast = $('undoToast');
      const msg = $('undoMessage');
      const undoBtn = $('undoButton');
      if (!toast || !msg) return;

      clearTimeout(undoTimer);
      undoAction = action;
      msg.textContent = message;
      if (undoBtn) undoBtn.hidden = false;
      toast.hidden = false;

      undoTimer = setTimeout(() => {
        undoAction = null;
        toast.hidden = true;
      }, 8000);
    },

    performUndo() {
      if (!undoAction) return;
      const action = undoAction;
      clearTimeout(undoTimer);
      undoAction = null;
      $('undoToast').hidden = true;

      if (action.type === 'link') {
        const category = window.App.categories.find(item => item.id === action.categoryId);
        if (category) {
          category.links.splice(Math.min(action.index, category.links.length), 0, action.link);
        }
      } else if (action.type === 'category') {
        window.App.categories.splice(Math.min(action.index, window.App.categories.length), 0, action.category);
        if (action.wasOpen || editMode) openCategoryIds.add(action.category.id);
      }

      window.App.saveCategories();
      this.render();
    },

    // ── Top Navigation Bar: Quick Access Slots ───────────────────────

    renderQuickAccessBar() {
      const container = $('quickNavSlots');
      if (!container) return;
      container.innerHTML = '';

      const isEdit = document.body.classList.contains('edit-mode');
      const list = window.App.quickAccessList.slice(0, 5);

      list.forEach((item, index) => {
        const slot = document.createElement('div');
        slot.className = 'qa-slot';
        slot.dataset.index = index;

        if (isEdit) {
          slot.setAttribute('draggable', 'true');

          slot.addEventListener('dragstart', e => {
            window.App.draggedQAIndex = index;
            slot.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', index);
          });

          slot.addEventListener('dragend', () => {
            slot.classList.remove('dragging');
            window.App.draggedQAIndex = null;
            document.querySelectorAll('.qa-slot').forEach(s => s.classList.remove('drag-over'));
          });

          slot.addEventListener('dragover', e => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            slot.classList.add('drag-over');
          });

          slot.addEventListener('dragleave', () => {
            slot.classList.remove('drag-over');
          });

          slot.addEventListener('drop', e => {
            e.preventDefault();
            slot.classList.remove('drag-over');
            const dragged = window.App.draggedQAIndex;
            if (dragged !== null && dragged !== index) {
              const moved = window.App.quickAccessList.splice(dragged, 1)[0];
              window.App.quickAccessList.splice(index, 0, moved);
              window.App.saveQuickAccess();
              UI.renderQuickAccessBar();
            }
          });
        }

        const btn = document.createElement('button');
        btn.className = 'qa-logo-btn';
        btn.type = 'button';
        btn.title = item.name || 'Quick Access';

        let faviconUrl = item.icon;
        if (!faviconUrl && item.url) {
          try {
            const u = new URL(item.url);
            faviconUrl = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(u.hostname) + '&sz=64';
          } catch (e) {
            faviconUrl = '';
          }
        }

        const img = document.createElement('img');
        img.alt = item.name || 'Site';
        this.loadFaviconWithFallback(img, item.url || item.icon, () => {
          img.remove();
          const fallback = document.createElement('span');
          fallback.className = 'qa-fallback-icon emoji-icon';
          const initials = (item.name || 'W').trim().charAt(0).toUpperCase();
          fallback.textContent = initials || '🌐';
          btn.appendChild(fallback);
        });
        btn.appendChild(img);

        // Guest Auth Trigger on Click & History Tracking
        btn.addEventListener('click', e => {
          e.stopPropagation();
          if (editMode) return;
          const targetUrl = item.url;
          if (!window.App.isValidHttpUrl(targetUrl)) {
            UI.showToast('⚠️ Blocked opening unsafe website address.');
            return;
          }

          // Record history if website exists in categories
          let foundLink = null;
          for (const cat of (window.App.categories || [])) {
            const match = (cat.links || []).find(l => l.url === targetUrl || l.name === item.name);
            if (match) {
              foundLink = match;
              break;
            }
          }
          if (foundLink) {
            window.App.recordLinkHistory(foundLink);
          }
          if (item.url) {
            window.open(item.url, '_blank', 'noopener,noreferrer');
          }
        });

        slot.appendChild(btn);

        // Minus badge in Edit Mode
        const removeBadge = document.createElement('button');
        removeBadge.className = 'qa-remove-badge';
        removeBadge.type = 'button';
        removeBadge.title = 'Remove ' + item.name;
        const removeIcon = document.createElement('span');
        removeIcon.className = 'emoji-icon';
        removeIcon.textContent = '−';
        removeBadge.appendChild(removeIcon);
        removeBadge.addEventListener('click', e => {
          e.stopPropagation();
          window.App.quickAccessList.splice(index, 1);
          window.App.saveQuickAccess();
          UI.renderQuickAccessBar();
        });
        slot.appendChild(removeBadge);

        container.appendChild(slot);
      });

      // Show plus button for empty slots (< 5) when in edit mode
      if (isEdit && window.App.quickAccessList.length < 5) {
        const emptySlot = document.createElement('div');
        emptySlot.className = 'qa-slot';
        const addBtn = document.createElement('button');
        addBtn.className = 'qa-empty-slot-btn';
        addBtn.type = 'button';
        addBtn.title = 'Add Quick Access Website';
        const addIcon = document.createElement('span');
        addIcon.className = 'emoji-icon';
        addIcon.textContent = '＋';
        addBtn.appendChild(addIcon);
        addBtn.addEventListener('click', e => {
          e.stopPropagation();
          UI.openQAPicker();
        });
        emptySlot.appendChild(addBtn);
        container.appendChild(emptySlot);
      }
    },

    openQAPicker() {
      const modal = $('qaPickerModal');
      const bodyEl = $('qaPickerBody');
      if (!modal || !bodyEl) return;
      this.rememberModalTrigger(modal, document.activeElement,
        () => document.querySelector('#quickNavSlots button'));

      bodyEl.innerHTML = '';
      const categories = window.App.categories || [];

      if (categories.length === 0) {
        bodyEl.innerHTML = '<p style="color:rgba(255,255,255,0.6);text-align:center;padding:16px;">No categories found.</p>';
      } else {
        categories.forEach(cat => {
          if (!cat.links || cat.links.length === 0) return;
          const group = document.createElement('div');
          group.className = 'qa-picker-cat-group';

          const head = document.createElement('div');
          head.className = 'qa-picker-cat-head';

          // Safe DOM rendering (Section 5)
          const catNameSpan = document.createElement('span');
          catNameSpan.textContent = `${cat.name} (${cat.links.length})`;
          const catArrowSpan = document.createElement('span');
          catArrowSpan.className = 'emoji-icon';
          catArrowSpan.style.fontSize = '11px';
          catArrowSpan.style.opacity = '0.6';
          catArrowSpan.textContent = '▾';
          head.append(catNameSpan, catArrowSpan);

          head.addEventListener('click', () => {
            document.querySelectorAll('.qa-picker-cat-group.open').forEach(g => {
              if (g !== group) g.classList.remove('open');
            });
            group.classList.toggle('open');
          });

          const linksCont = document.createElement('div');
          linksCont.className = 'qa-picker-links';

          cat.links.forEach(l => {
            const cleanUrl = window.App.sanitizeHttpUrl(l.url);
            if (!cleanUrl) return;
            const cleanIcon = 'https://www.google.com/s2/favicons?domain=' +
              encodeURIComponent(new URL(cleanUrl).hostname) + '&sz=64';
            const itemRow = document.createElement('div');
            itemRow.className = 'qa-picker-link-item';

            const iconSlot = document.createElement('span');
            iconSlot.className = 'qa-picker-icon-slot';

            const img = document.createElement('img');
            img.alt = '';
            img.className = 'qa-picker-icon-img';
            this.loadFaviconWithFallback(img, cleanUrl, () => {
              img.remove();
              const globe = document.createElement('span');
              globe.className = 'globe-fallback emoji-icon';
              globe.textContent = '🌐';
              iconSlot.appendChild(globe);
            });
            iconSlot.appendChild(img);

            const titleSpan = document.createElement('span');
            titleSpan.className = 'qa-picker-link-title';
            titleSpan.textContent = l.name || cleanUrl;

            itemRow.appendChild(iconSlot);
            itemRow.appendChild(titleSpan);

            itemRow.addEventListener('click', () => {
              if (window.App.quickAccessList.length >= 5) {
                UI.showToast('Maximum 5 quick access websites allowed. Remove one first.');
                this.closeModal(modal);
                return;
              }
              window.App.quickAccessList.push({
                name: l.name || 'Site',
                url: cleanUrl,
                icon: cleanIcon
              });
              window.App.saveQuickAccess();
              UI.renderQuickAccessBar();
              this.closeModal(modal);
            });

            linksCont.appendChild(itemRow);
          });

          group.appendChild(head);
          group.appendChild(linksCont);
          bodyEl.appendChild(group);
        });
      }

      modal.hidden = false;
    },

    // ── Main Category Grid Rendering (4-Column Layout) ───────────────

    getColumnCount() {
      const containerWidth = $('mainContent').clientWidth || window.innerWidth;
      if (containerWidth < 600) return 1;
      if (containerWidth < 900) return 2;
      if (containerWidth < 1150) return 3;
      return 4;
    },

    render() {
      const searchInput = $('siteSearch');
      const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
      const categoriesContainer = $('categories');
      if (!categoriesContainer) return;

      this.clearCategoryReorder();
      this.clearLinkReorder();
      const columnCount = this.getColumnCount();
      lastColumnCount = columnCount;
      categoriesContainer.replaceChildren();

      const columns = [];
      for (let i = 0; i < columnCount; i++) {
        const col = document.createElement('div');
        col.className = 'category-column';
        columns.push(col);
        categoriesContainer.append(col);
      }

      let hasVisibleCategory = false;
      const categories = window.App.categories || [];

      categories.forEach((category, index) => {
        const card = this.buildCategoryCard(category, query);
        if (!card.hidden) hasVisibleCategory = true;
        columns[index % columnCount].append(card);
      });

      if (draftCategoryActive) {
        columns[categories.length % columnCount].append(this.buildDraftCard());
      }

      const noRes = $('noResults');
      if (noRes) noRes.hidden = !query || hasVisibleCategory;

      const editBtn = $('editModeButton');
      if (editBtn) {
        editBtn.querySelector('.emoji-icon').textContent = editMode ? '✓' : '✏️';
        editBtn.querySelector('.menu-label').textContent = editMode ? 'Finish editing' : 'Edit category';
      }

      this.renderQuickAccessBar();
    },

    bindCategoryReorder() {
      const container = $('categories');
      container.addEventListener('dragover', e => {
        if (!categoryDrag) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        this.previewCategoryReorder(e);
      });
      container.addEventListener('drop', e => {
        if (!categoryDrag) return;
        e.preventDefault();
        this.previewCategoryReorder(e);
        const { from, to } = categoryDrag;
        if (from === to) {
          this.clearCategoryReorder();
          return;
        }
        const [moved] = window.App.categories.splice(from, 1);
        window.App.categories.splice(to, 0, moved);
        window.App.saveCategories();
        this.render();
      });
      window.addEventListener('dragend', () => this.clearCategoryReorder());
    },

    startCategoryReorder(card, e) {
      const container = $('categories');
      const columns = Array.from(container.children);
      const cardsById = new Map(Array.from(container.querySelectorAll('.category-column > section[data-category-id]'),
        node => [node.dataset.categoryId, node]));
      const cards = window.App.categories.map(category => cardsById.get(category.id));
      const from = cards.indexOf(card);
      const origin = container.getBoundingClientRect();
      const slots = cards.flatMap((node, index) => {
        if (node.hidden) return [];
        const rect = node.getBoundingClientRect();
        return [{ index, left: rect.left - origin.left, right: rect.right - origin.left,
          top: rect.top - origin.top, bottom: rect.bottom - origin.top }];
      });
      const placeholder = document.createElement('div');
      placeholder.className = 'category-reorder-slot';
      placeholder.setAttribute('aria-hidden', 'true');
      placeholder.style.height = card.getBoundingClientRect().height + 'px';

      const drag = { card, cards, columns, container, slots, placeholder, from, to: from, animations: new Map() };
      categoryDrag = drag;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', 'category:' + card.dataset.categoryId);
      // Let the browser capture the full native drag image before replacing the card with its slot.
      drag.frame = requestAnimationFrame(() => {
        card.before(placeholder);
        card.classList.add('category-reorder-source');
        container.classList.add('is-reordering');
      });
    },

    previewCategoryReorder(e) {
      const drag = categoryDrag;
      if (!drag.placeholder.isConnected) return;
      const origin = drag.container.getBoundingClientRect();
      const x = e.clientX - origin.left;
      const y = e.clientY - origin.top;
      // Keep hit testing tied to the starting layout so animated cards cannot change their own targets.
      const horizontalDistance = slot => Math.max(slot.left - x, 0, x - slot.right);
      const verticalDistance = slot => Math.max(slot.top - y, 0, y - slot.bottom);
      const target = drag.slots.reduce((closest, slot) => {
        // Choose the column first, then its nearest row, even below a short column.
        const across = horizontalDistance(slot) - horizontalDistance(closest);
        return across < 0 || (across === 0 && verticalDistance(slot) < verticalDistance(closest))
          ? slot : closest;
      });
      const to = target.index;
      if (to === drag.to) return;
      drag.to = to;

      const neighbors = drag.cards.filter(card => card !== drag.card && !card.hidden);
      const oldRects = neighbors.map(card => card.getBoundingClientRect());
      for (const animation of drag.animations.values()) animation.cancel();
      drag.animations.clear();

      const order = [...drag.cards];
      order.splice(drag.from, 1);
      order.splice(to, 0, drag.placeholder);
      this.placeCategoryCards(order, drag.columns);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      neighbors.forEach((card, index) => {
        const rect = card.getBoundingClientRect();
        const x = oldRects[index].left - rect.left;
        const y = oldRects[index].top - rect.top;
        if (x || y) {
          drag.animations.set(card, card.animate(
            [{ transform: 'translate(' + x + 'px, ' + y + 'px)' }, { transform: 'none' }],
            { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          ));
        }
      });
    },

    placeCategoryCards(cards, columns) {
      const anchors = columns.map(column => column.querySelector('.draft-card'));
      for (let index = cards.length - 1; index >= 0; index--) {
        const columnIndex = index % columns.length;
        const card = cards[index];
        const anchor = anchors[columnIndex];
        if (card.parentNode !== columns[columnIndex] || card.nextElementSibling !== anchor) {
          columns[columnIndex].insertBefore(card, anchor);
        }
        anchors[columnIndex] = card;
      }
    },

    clearCategoryReorder() {
      if (!categoryDrag) return;
      const drag = categoryDrag;
      categoryDrag = null;
      cancelAnimationFrame(drag.frame);
      for (const animation of drag.animations.values()) animation.cancel();
      drag.placeholder.remove();
      drag.card.classList.remove('category-reorder-source');
      drag.container.classList.remove('is-reordering');
      this.placeCategoryCards(drag.cards, drag.columns);
    },

    buildCategoryCard(category, query) {
      // Strictly preserve manual priority order (no auto-sorting by history)
      const links = category.links || [];
      const matchingLinks = links.filter(link =>
        !query ||
        (link.name && link.name.toLowerCase().includes(query)) ||
        (link.url && link.url.toLowerCase().includes(query))
      );

      const card = document.createElement('section');
      card.className = 'card';
      card.dataset.categoryId = category.id;
      if (category.accentColor) {
        card.style.setProperty('--cat-accent', category.accentColor);
      }
      card.hidden = Boolean(query && matchingLinks.length === 0);
      categoryCards.set(card, category);

      if (editMode) {
        card.draggable = true;
        let interactiveStart = false;
        card.addEventListener('pointerdown', e => {
          interactiveStart = Boolean(e.target.closest('button, input, textarea, select, a, .link-row'));
        });

        card.addEventListener('dragstart', e => {
          if (e.target !== card) return;
          if (interactiveStart) {
            e.preventDefault();
            return;
          }
          this.startCategoryReorder(card, e);
        });
      }
      const heading = document.createElement('h2');
      heading.className = 'category-heading';

      // Renaming in edit mode
      if (editMode && renamingCategoryId === category.id) {
        const renameForm = document.createElement('form');
        renameForm.className = 'category-rename-form';
        const renameInput = document.createElement('input');
        renameInput.className = 'category-rename-input';
        renameInput.value = category.name;
        renameInput.maxLength = 50;
        renameInput.required = true;

        renameForm.append(renameInput);
        heading.append(renameForm);

        requestAnimationFrame(() => {
          renameInput.focus();
          renameInput.select();
        });

        const commitRename = () => {
          const newName = renameInput.value.trim();
          if (newName && newName !== category.name) {
            category.name = newName;
            window.App.saveCategories();
          }
          renamingCategoryId = null;
          UI.render();
        };

        renameForm.addEventListener('submit', e => {
          e.preventDefault();
          commitRename();
        });

        renameInput.addEventListener('blur', () => {
          setTimeout(() => {
            if (renamingCategoryId === category.id) commitRename();
          }, 140);
        });
      } else {
        const titleButton = document.createElement('button');
        titleButton.className = 'category-title';
        titleButton.type = 'button';
        titleButton.textContent = category.name;
        titleButton.title = editMode ? 'Double-click to rename' : 'Click to open/close';

        const isOpen = editMode || openCategoryIds.has(category.id) || searchAutoOpenIds.has(category.id);
        titleButton.setAttribute('aria-expanded', String(isOpen));
        // Section 2 Fix: Never disable titleButton so dblclick works cleanly in Edit Mode
        titleButton.disabled = false;

        titleButton.addEventListener('click', e => {
          if (editMode) return;
          const currentlyOpen = openCategoryIds.has(category.id) || searchAutoOpenIds.has(category.id);
          if (e.ctrlKey) {
            if (currentlyOpen) {
              openCategoryIds.delete(category.id);
              searchAutoOpenIds.delete(category.id);
            } else {
              openCategoryIds.add(category.id);
              searchAutoOpenIds.delete(category.id);
            }
          } else {
            openCategoryIds.clear();
            searchAutoOpenIds.clear();
            if (!currentlyOpen) openCategoryIds.add(category.id);
          }
          UI.render();
        });

        if (editMode) {
          titleButton.addEventListener('dblclick', e => {
            e.preventDefault();
            e.stopPropagation();
            clearInlineEditing();
            renamingCategoryId = category.id;
            UI.render();
          });
        }

        heading.append(titleButton);
      }

      if (editMode) {
        const pencil = document.createElement('button');
        pencil.className = 'pencil-button';
        pencil.type = 'button';
        const pencilIcon = document.createElement('span');
        pencilIcon.className = 'emoji-icon';
        pencilIcon.textContent = '✏';
        pencil.appendChild(pencilIcon);
        pencil.title = 'Edit links in ' + category.name;
        pencil.addEventListener('click', e => {
          e.stopPropagation();
          const nextCategoryId = editingCategoryId === category.id ? null : category.id;
          clearInlineEditing();
          editingCategoryId = nextCategoryId;
          UI.render();
        });
        heading.append(pencil);
      }

      card.append(heading);

      const isOpen = editMode || openCategoryIds.has(category.id) || searchAutoOpenIds.has(category.id);
      const linksPanel = document.createElement('div');
      linksPanel.className = 'category-links';
      linksPanel.hidden = !isOpen;
      card.classList.toggle('is-collapsed', !isOpen);

      const rows = document.createElement('div');
      rows.className = 'category-link-list';
      linksPanel.append(rows);

      if (matchingLinks.length === 0 && !query) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'empty-category';
        emptyMsg.textContent = 'No websites yet. Click pencil to add.';
        rows.append(emptyMsg);
      }

      const showRemove = editMode && editingCategoryId === category.id;
      matchingLinks.forEach(link => {
        rows.append(this.buildWebsiteLink(category, link, showRemove));
      });

      if (showRemove) {
        const footer = document.createElement('div');
        footer.className = 'category-editor-footer';
        linksPanel.append(footer);
        if (linkFormCategoryId === category.id) {
          footer.append(this.buildAddLinkForm(category));
        }

        const editorActions = document.createElement('div');
        editorActions.className = 'category-editor-actions';

        const addLinkBtn = document.createElement('button');
        addLinkBtn.className = 'editor-button add-link-button';
        addLinkBtn.type = 'button';
        addLinkBtn.textContent = '＋ Add link';
        addLinkBtn.addEventListener('click', () => {
          clearInlineEditing();
          editingCategoryId = category.id;
          linkFormCategoryId = category.id;
          UI.render();
        });

        const removeCatBtn = document.createElement('button');
        removeCatBtn.className = 'editor-button remove-category-button';
        removeCatBtn.type = 'button';
        removeCatBtn.textContent = '− Remove category';
        removeCatBtn.addEventListener('click', () => {
          this.removeCategory(category);
        });

        editorActions.append(addLinkBtn, removeCatBtn);

        const colorRow = document.createElement('div');
        colorRow.className = 'cat-color-row';
        const colorLabel = document.createElement('span');
        colorLabel.textContent = 'Accent:';
        colorRow.append(colorLabel);

        CAT_ACCENTS.forEach(hex => {
          const sw = document.createElement('button');
          sw.type = 'button';
          sw.className = 'cat-color-swatch' + (category.accentColor === hex ? ' is-active' : '');
          sw.style.background = hex;
          sw.title = 'Category color ' + hex;
          sw.addEventListener('click', () => {
            category.accentColor = category.accentColor === hex ? '' : hex;
            window.App.saveCategories();
            UI.render();
          });
          colorRow.append(sw);
        });

        editorActions.append(colorRow);
        footer.append(editorActions);
      }

      card.append(linksPanel);
      return card;
    },

    bindLinkReorder() {
      const container = $('categories');

      container.addEventListener('dragover', e => {
        if (!linkDrag) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        this.previewLinkReorder(e);
      });

      document.addEventListener('dragover', e => {
        if (!linkDrag) return;
        if (container.contains(e.target)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      });

      document.addEventListener('drop', e => {
        if (!linkDrag) return;
        e.preventDefault();
        if (container.contains(e.target)) this.previewLinkReorder(e);
        const { category, link, targetCategory, targetIdx, cardSlots } = linkDrag;
        const slot = cardSlots.find(s => s.category === targetCategory);
        const otherLinks = slot ? slot.rows.map(r => linkRows.get(r)).filter(Boolean) : [];
        const anchor = targetIdx < otherLinks.length ? otherLinks[targetIdx] : null;
        const after = anchor === null;
        this.clearLinkReorder();
        if (window.App.moveLink(category, link, targetCategory, anchor, after)) {
          this.render();
        }
      });

      window.addEventListener('dragend', () => this.clearLinkReorder(), true);
      window.addEventListener('pointerup', () => {
        const releasedDrag = linkDrag;
        if (!releasedDrag) return;
        setTimeout(() => {
          if (linkDrag === releasedDrag) this.clearLinkReorder();
        }, 0);
      }, true);
    },

    startLinkReorder(row, category, link, e) {
      const container = $('categories');
      const cardSlots = Array.from(container.querySelectorAll('.category-column > section[data-category-id]'))
        .filter(card => !card.hidden)
        .map(card => {
          const rect = card.getBoundingClientRect();
          const list = card.querySelector('.category-link-list');
          const rows = Array.from(list.querySelectorAll('.link-row')).filter(r => r !== row);
          const rowSlots = rows.map(r => {
            const rr = r.getBoundingClientRect();
            return { midY: (rr.top + rr.bottom) / 2 };
          });
          return { card, category: categoryCards.get(card), list, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, rows, rowSlots };
        });

      const allOtherRows = Array.from(container.querySelectorAll('.link-row')).filter(r => r !== row);
      const originList = row.parentElement;
      const nextNode = row.nextSibling;
      const fromIdx = Array.from(originList.querySelectorAll('.link-row')).indexOf(row);

      const placeholder = document.createElement('div');
      placeholder.className = 'link-reorder-slot';
      placeholder.setAttribute('aria-hidden', 'true');
      placeholder.style.height = row.getBoundingClientRect().height + 'px';

      const drag = {
        row, category, link, container, originList, nextNode, placeholder, cardSlots, allOtherRows,
        targetCategory: category, targetIdx: fromIdx, targetKey: category.id + ':' + fromIdx,
        animations: new Map()
      };
      linkDrag = drag;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', 'link:' + link.id);
      drag.frame = requestAnimationFrame(() => {
        row.before(placeholder);
        row.classList.add('link-reorder-source');
        container.classList.add('is-reordering-link');
      });
    },

    previewLinkReorder(e) {
      const drag = linkDrag;
      if (!drag || !drag.placeholder.isConnected || !drag.cardSlots.length) return;
      const x = e.clientX;
      const y = e.clientY;
      const horiz = s => Math.max(s.left - x, 0, x - s.right);
      const vert = s => Math.max(s.top - y, 0, y - s.bottom);

      let targetSlot = drag.cardSlots.find(s => x >= s.left && x <= s.right && y >= s.top && y <= s.bottom);
      if (!targetSlot) {
        targetSlot = drag.cardSlots.reduce((best, slot) => {
          const dBest = horiz(best) + vert(best);
          const dSlot = horiz(slot) + vert(slot);
          return dSlot < dBest ? slot : best;
        });
      }

      const targetIdx = targetSlot.rowSlots.filter(rs => rs.midY <= y).length;
      const targetKey = targetSlot.category.id + ':' + targetIdx;
      if (targetKey === drag.targetKey) return;

      drag.targetCategory = targetSlot.category;
      drag.targetIdx = targetIdx;
      drag.targetKey = targetKey;

      const oldRects = drag.allOtherRows.map(r => r.getBoundingClientRect());
      for (const anim of drag.animations.values()) anim.cancel();
      drag.animations.clear();

      const emptyMsg = targetSlot.list.querySelector('.empty-category');
      if (emptyMsg) emptyMsg.hidden = true;
      if (drag.originList !== targetSlot.list && drag.originList.querySelectorAll('.link-row:not(.link-reorder-source)').length === 0) {
        const origEmpty = drag.originList.querySelector('.empty-category');
        if (origEmpty) origEmpty.hidden = false;
      }

      if (targetSlot.rows[targetIdx]) {
        targetSlot.rows[targetIdx].before(drag.placeholder);
      } else {
        targetSlot.list.append(drag.placeholder);
      }

      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      drag.allOtherRows.forEach((r, i) => {
        const rect = r.getBoundingClientRect();
        const dx = oldRects[i].left - rect.left;
        const dy = oldRects[i].top - rect.top;
        if (dx || dy) {
          drag.animations.set(r, r.animate(
            [{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'none' }],
            { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          ));
        }
      });
    },

    clearLinkReorder() {
      if (!linkDrag) return;
      const drag = linkDrag;
      linkDrag = null;
      cancelAnimationFrame(drag.frame);
      for (const anim of drag.animations.values()) anim.cancel();
      drag.placeholder.remove();
      drag.row.classList.remove('link-reorder-source');
      drag.container.classList.remove('is-reordering-link');
      if (drag.nextNode && drag.nextNode.parentNode === drag.originList) {
        drag.originList.insertBefore(drag.row, drag.nextNode);
      } else if (drag.row.parentNode !== drag.originList) {
        drag.originList.append(drag.row);
      }
      drag.cardSlots.forEach(s => {
        const emptyMsg = s.list.querySelector('.empty-category');
        if (emptyMsg) emptyMsg.hidden = s.list.querySelectorAll('.link-row').length > 0;
      });
    },

    buildWebsiteLink(category, link, showRemove) {
      if (editMode && editingLink === link) {
        return this.buildEditLinkForm(category, link);
      }

      const row = document.createElement('div');
      row.className = 'link-row';
      if (editMode) {
        row.draggable = true;
        linkRows.set(row, link);
        let startedOnControl = false;
        row.addEventListener('pointerdown', e => {
          startedOnControl = Boolean(e.target.closest('button, .website-name'));
        });
        row.addEventListener('dragstart', e => {
          e.stopPropagation();
          if (startedOnControl || e.target !== row || !e.dataTransfer) {
            e.preventDefault();
            return;
          }
          this.clearLinkReorder();
          this.startLinkReorder(row, category, link, e);
        });
      }

      const anchor = document.createElement('a');
      anchor.className = 'website-link';
      anchor.href = link.url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.draggable = false;

      const dot = document.createElement('span');
      dot.className = 'dot emoji-icon';
      dot.setAttribute('aria-hidden', 'true');

      const name = document.createElement('span');
      name.className = 'website-name';
      name.textContent = link.name;

      const logo = this.makeLogo(link.url, link.name);
      const descText = (link.description || '').trim();
      anchor.title = descText;
      anchor.append(dot, name, logo);

      // Guest Mode Navigation & Strict URL Validation
      anchor.addEventListener('click', e => {
        if (editMode) {
          e.preventDefault();
          return;
        }

        e.preventDefault();
        if (!window.App.isValidHttpUrl(link.url)) {
          UI.showToast('⚠️ Blocked opening unsafe website address.');
          return;
        }

        window.App.recordLinkHistory(link);
        window.open(link.url, '_blank', 'noopener,noreferrer');
      });

      if (editMode) {
        name.title = descText
          ? descText + ' · Double-click to edit name or address'
          : 'Double-click to edit name or address';
        name.addEventListener('dblclick', e => {
          e.preventDefault();
          e.stopPropagation();
          clearInlineEditing();
          editingCategoryId = category.id;
          editingLink = link;
          UI.render();
        });
      } else {
        anchor.title = descText
          ? `${link.name} · Note: ${descText} (Right-click for details)`
          : link.name + ' · Right-click for details & history';
        anchor.addEventListener('contextmenu', e => {
          e.preventDefault();
          UI.openLinkDetailsDialog(category, link, anchor);
        });
      }

      row.append(anchor);

      if (showRemove) {
        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-link';
        removeBtn.type = 'button';
        removeBtn.textContent = '−';
        removeBtn.title = 'Remove ' + link.name;
        removeBtn.addEventListener('click', () => {
          this.removeLink(category, link);
        });
        row.append(removeBtn);
      }

      return row;
    },

    makeLogo(url, websiteName) {
      const slot = document.createElement('span');
      slot.className = 'logo-slot';

      const img = document.createElement('img');
      img.className = 'site-logo';
      img.alt = '';
      img.loading = 'lazy';
      img.draggable = false;

      const fallback = document.createElement('span');
      fallback.className = 'logo-fallback emoji-icon';
      const initials = (websiteName || 'W').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
      fallback.textContent = initials || '🌐';
      fallback.hidden = true;
      slot.append(img, fallback);

      // Chained 3-source favicon fallback (Section 4)
      this.loadFaviconWithFallback(img, url, () => {
        img.hidden = true;
        fallback.hidden = false;
      });

      return slot;
    },

    buildAddLinkForm(category) {
      const form = document.createElement('form');
      form.className = 'link-form';

      const nameInput = document.createElement('input');
      nameInput.name = 'websiteName';
      nameInput.placeholder = 'Website name';
      nameInput.required = true;

      const urlInput = document.createElement('input');
      urlInput.name = 'websiteUrl';
      urlInput.placeholder = 'Website address (e.g. example.com)';
      urlInput.required = true;

      const actions = document.createElement('div');
      actions.className = 'form-actions';

      const errorEl = document.createElement('p');
      errorEl.className = 'form-error';
      errorEl.hidden = true;

      const warnEl = document.createElement('p');
      warnEl.className = 'form-warning';
      warnEl.hidden = true;

      const checkDup = () => {
        const dup = window.App.findDuplicateLink(urlInput.value.trim());
        if (dup) {
          warnEl.textContent = `Note: Also saved in "${dup.category.name}".`;
          warnEl.hidden = false;
        } else {
          warnEl.hidden = true;
        }
      };
      urlInput.addEventListener('input', () => {
        errorEl.hidden = true;
        checkDup();
      });

      const saveBtn = document.createElement('button');
      saveBtn.className = 'editor-button save-link-button';
      saveBtn.type = 'submit';
      saveBtn.textContent = 'Save link';

      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'editor-button cancel-link-button';
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => {
        linkFormCategoryId = null;
        formError = '';
        UI.render();
      });

      actions.append(saveBtn, cancelBtn);
      form.append(nameInput, urlInput, warnEl, errorEl, actions);

      form.addEventListener('submit', e => {
        e.preventDefault();
        const n = nameInput.value.trim();
        let u = urlInput.value.trim();
        if (!n || !u) return;

        if (!window.App.isValidHttpUrl(u)) {
          errorEl.textContent = 'Enter a valid http:// or https:// website address.';
          errorEl.hidden = false;
          return;
        }

        u = window.App.sanitizeHttpUrl(u);
        category.links.push({
          id: 'link-' + Date.now(),
          name: n,
          url: u,
          createdAt: Date.now(),
          description: '',
          history: []
        });

        window.App.saveCategories();
        linkFormCategoryId = null;
        UI.render();
      });

      return form;
    },

    buildEditLinkForm(category, link) {
      const form = document.createElement('form');
      form.className = 'link-form link-edit-form';

      const title = document.createElement('div');
      title.className = 'form-title';
      title.textContent = 'Edit website link';

      const nameInput = document.createElement('input');
      nameInput.value = link.name;
      nameInput.required = true;

      const urlInput = document.createElement('input');
      urlInput.value = link.url;
      urlInput.required = true;

      const errorEl = document.createElement('p');
      errorEl.className = 'form-error';
      errorEl.hidden = true;

      const warnEl = document.createElement('p');
      warnEl.className = 'form-warning';
      warnEl.hidden = true;

      const checkDup = () => {
        const dup = window.App.findDuplicateLink(urlInput.value.trim(), link);
        if (dup) {
          warnEl.textContent = `Note: Also saved in "${dup.category.name}".`;
          warnEl.hidden = false;
        } else {
          warnEl.hidden = true;
        }
      };
      urlInput.addEventListener('input', () => {
        errorEl.hidden = true;
        checkDup();
      });
      checkDup();

      const actions = document.createElement('div');
      actions.className = 'form-actions';

      const saveBtn = document.createElement('button');
      saveBtn.className = 'editor-button save-link-button';
      saveBtn.type = 'submit';
      saveBtn.textContent = 'Save changes';

      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'editor-button cancel-link-button';
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => {
        editingLink = null;
        UI.render();
      });

      actions.append(saveBtn, cancelBtn);
      form.append(title, nameInput, urlInput, warnEl, errorEl, actions);

      form.addEventListener('submit', e => {
        e.preventDefault();
        const n = nameInput.value.trim();
        let u = urlInput.value.trim();
        if (!n || !u) return;

        if (!window.App.isValidHttpUrl(u)) {
          errorEl.textContent = 'Enter a valid http:// or https:// website address.';
          errorEl.hidden = false;
          return;
        }

        const oldUrl = link.url;
        u = window.App.sanitizeHttpUrl(u);
        link.name = n;
        link.url = u;
        window.App.syncQuickAccessWithLink(oldUrl, link);
        window.App.saveCategories();
        editingLink = null;
        UI.render();
      });

      return form;
    },

    buildDraftCard() {
      const card = document.createElement('section');
      card.className = 'card draft-card';
      const form = document.createElement('form');
      const heading = document.createElement('h2');
      heading.className = 'category-heading';

      const input = document.createElement('input');
      input.className = 'draft-name';
      input.placeholder = 'New category name';
      input.required = true;

      heading.append(input);
      form.append(heading);

      const cancel = document.createElement('button');
      cancel.className = 'cancel-draft-button';
      cancel.type = 'button';
      cancel.textContent = 'Cancel';
      cancel.addEventListener('click', () => {
        draftCategoryActive = false;
        UI.render();
      });

      form.append(cancel);

      form.addEventListener('submit', e => {
        e.preventDefault();
        const n = input.value.trim();
        if (!n) return;

        window.App.categories.push({
          id: 'cat-' + Date.now(),
          name: n,
          links: []
        });

        draftCategoryActive = false;
        window.App.saveCategories();
        UI.render();
      });

      card.append(form);
      return card;
    },

    removeLink(category, link) {
      const idx = category.links.indexOf(link);
      if (idx >= 0) {
        category.links.splice(idx, 1);
        window.App.removeQuickAccessByUrl(link.url);
        window.App.saveCategories();
        this.showUndo(`Removed “${link.name}”.`, { type: 'link', categoryId: category.id, link, index: idx });
        this.render();
      }
    },

    removeCategory(category) {
      const idx = window.App.categories.findIndex(c => c.id === category.id);
      if (idx >= 0) {
        window.App.categories.splice(idx, 1);
        (category.links || []).forEach(l => window.App.removeQuickAccessByUrl(l.url));
        window.App.saveCategories();
        this.showUndo(`Removed category “${category.name}”.`, { type: 'category', category, index: idx, wasOpen: openCategoryIds.has(category.id) });
        this.render();
      }
    },

    toggleAllCategories() {
      const categories = window.App.categories || [];
      const allOpen = categories.every(cat => openCategoryIds.has(cat.id));

      if (allOpen) {
        openCategoryIds.clear();
        searchAutoOpenIds.clear();
      } else {
        categories.forEach(cat => openCategoryIds.add(cat.id));
      }
      this.render();
    },

    // ── Global Keyboard Shortcuts (Requirement 5) ────────────────────

    bindShortcuts() {
      window.addEventListener('keydown', e => {
        if (document.querySelector('.font-dialog[open]')) return;
        const active = document.activeElement;
        const isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);

        // Alt + 1..5: Open Quick Access slot 1..5
        if (e.altKey && !e.ctrlKey && !e.metaKey && ['1', '2', '3', '4', '5'].includes(e.key)) {
          const item = (window.App.quickAccessList || [])[Number(e.key) - 1];
          if (item && window.App.isValidHttpUrl(item.url)) {
            e.preventDefault();
            for (const cat of (window.App.categories || [])) {
              const match = (cat.links || []).find(l => l.url === item.url || l.name === item.name);
              if (match) {
                window.App.recordLinkHistory(match);
                break;
              }
            }
            window.open(item.url, '_blank', 'noopener,noreferrer');
            return;
          }
        }

        // Ctrl + A (or Cmd + A): Expand/open all categories simultaneously
        if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
          if (!isInput) {
            e.preventDefault();
            this.toggleAllCategories();
            return;
          }
        }

        // Ctrl + F: Focus search box
        if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
          e.preventDefault();
          const sb = $('siteSearch');
          if (sb) {
            sb.focus();
            sb.select();
          }
          return;
        }

        // Escape: Dismiss active modals and exit edit mode
        if (e.key === 'Escape') {
          if (!$('qaPickerModal').hidden) { this.closeModal($('qaPickerModal')); return; }
          if (!$('quickSaveOverlay').hidden) { this.closeModal($('quickSaveOverlay')); return; }
          if (!$('syncShareOverlay').hidden) { this.closeModal($('syncShareOverlay')); return; }
          if (!$('contactOverlay').hidden) { this.closeModal($('contactOverlay')); return; }
          if (!$('dialogOverlay').hidden) { this.closeModal($('dialogOverlay')); return; }
          if (window.AuthService) window.AuthService.closeAllAuthModals();
          if (!$('sidePanel').hidden) { this.closeSidePanel(); return; }

          if (editMode) {
            this.exitEditMode();
            return;
          }

          const sb = $('siteSearch');
          if (sb && sb.value) {
            sb.value = '';
            const clearBtn = $('searchClearBtn');
            if (clearBtn) clearBtn.hidden = true;
            searchAutoOpenIds.clear();
            this.render();
            sb.blur();
          }
        }
      });
    },

    // ── Theme Side-Panel UX & Click-Outside Dismissal (Requirement 4) ──

    bindThemePanel() {
      const panel = $('sidePanel');
      const trigger = $('themePencilBtn');
      const closeBtn = $('sidePanelClose');
      const resizer = $('panelResizer');

      let closeTimer;
      let openingFrame;
      const openSidePanel = () => {
        clearTimeout(closeTimer);
        loadCuratedFontsInBackground(activeFontId);
        loadWallpaperThumbnails(panel);
        panel.hidden = false;
        openingFrame = requestAnimationFrame(() => {
          panel.classList.add('is-open');
          if (resizer) resizer.hidden = false;
        });
      };

      const closeSidePanel = () => {
        cancelAnimationFrame(openingFrame);
        clearTimeout(closeTimer);
        if (resizer) resizer.hidden = true;
        panel.classList.remove('is-open');
        closeTimer = setTimeout(() => { panel.hidden = true; }, 320);
      };

      this.closeSidePanel = closeSidePanel;

      const colorsGrid = $('colorsGrid');
      const accentGrid = $('accentColorsGrid');
      const syncColorSwatches = selectedColor => {
        colorsGrid?.querySelectorAll('.color-swatch-btn').forEach(button => {
          const selected = Boolean(selectedColor && button.dataset.color === selectedColor);
          button.classList.toggle('active', selected);
          button.setAttribute('aria-pressed', String(selected));
        });
      };
      const syncAccentSwatches = selectedTitle => {
        accentGrid?.querySelectorAll('.accent-swatch-btn').forEach(button => {
          const selected = button.dataset.title === selectedTitle;
          button.classList.toggle('is-active', selected);
          button.setAttribute('aria-pressed', String(selected));
        });
      };
      let savedTheme;
      try { savedTheme = JSON.parse(localStorage.getItem('websiteOrganizerThemeSettingsV3') || 'null'); } catch {}
      syncColorSwatches(savedTheme?.type === 'color' ? savedTheme.value : null);
      const defaultAccent = accentGrid?.querySelector('.accent-swatch-btn.is-active')?.dataset.title;
      syncAccentSwatches(defaultAccent);

      trigger?.addEventListener('click', e => {
        e.stopPropagation();
        if (panel.classList.contains('is-open')) closeSidePanel();
        else openSidePanel();
      });

      closeBtn?.addEventListener('click', () => closeSidePanel());

      // Click-Outside Dismissal (Requirement 4)
      document.addEventListener('click', e => {
        if (!panel.hidden && panel.classList.contains('is-open')) {
          if (!panel.contains(e.target) && !trigger.contains(e.target) && !resizer?.contains(e.target) && !e.target.closest('.font-dialog')) {
            closeSidePanel();
          }
        }
      });

      // Swatches selection
      $('colorsGrid')?.addEventListener('click', e => {
        const btn = e.target.closest('.color-swatch-btn');
        if (!btn) return;
        const color = btn.dataset.color;
        syncColorSwatches(color);
        document.body.style.backgroundColor = color;
        document.body.style.backgroundImage = 'none';
        try { localStorage.setItem('websiteOrganizerThemeSettingsV3', JSON.stringify({ type: 'color', value: color })); } catch(err){}
      });

      // Themes selection (Misty Valley as default)
      const applyWallpaper = url => {
        const safeUrl = window.App.sanitizeThemeImageUrl(url);
        if (!safeUrl) {
          this.showToast('Choose a valid HTTP, HTTPS, or image data URL.');
          return;
        }
        document.body.style.backgroundColor = '#101820';
        document.body.style.backgroundImage = `linear-gradient(rgba(16, 24, 32, .38), rgba(16, 24, 32, .38)), url("${safeUrl}")`;
        syncColorSwatches(null);
        try { localStorage.setItem('websiteOrganizerThemeSettingsV3', JSON.stringify({ type: 'image', value: url.trim() })); } catch(err){}
      };

      $('themesGreeneryGrid')?.addEventListener('click', e => {
        const btn = e.target.closest('.theme-card-btn');
        if (btn && btn.dataset.url) applyWallpaper(btn.dataset.url);
      });

      $('themesStudyGrid')?.addEventListener('click', e => {
        const btn = e.target.closest('.theme-card-btn');
        if (btn && btn.dataset.url) applyWallpaper(btn.dataset.url);
      });

      // Accent Colors & Card Glass Opacity
      const saveAppearance = patch => {
        try {
          const cur = JSON.parse(localStorage.getItem(APPEARANCE_KEY) || '{}');
          localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ ...cur, ...patch }));
        } catch (err) {}
      };

      const opacitySlider = $('cardOpacitySlider');
      const opacityValue = $('cardOpacityValue');

      try {
        const savedApp = JSON.parse(localStorage.getItem(APPEARANCE_KEY) || 'null');
        if (savedApp) {
          if (savedApp.accentTitle) syncAccentSwatches(savedApp.accentTitle);
          if (savedApp.cardOpacity !== undefined && opacitySlider) {
            opacitySlider.value = String(savedApp.cardOpacity);
            if (opacityValue) opacityValue.textContent = Math.round(Number(savedApp.cardOpacity) * 100) + '%';
          }
        }
      } catch (err) {}

      accentGrid?.addEventListener('click', e => {
        const btn = e.target.closest('.accent-swatch-btn');
        if (!btn) return;
        const t = btn.dataset.title;
        const d = btn.dataset.dot;
        document.documentElement.style.setProperty('--accent-title', t);
        document.documentElement.style.setProperty('--accent-dot', d);
        syncAccentSwatches(t);
        saveAppearance({ accentTitle: t, accentDot: d });
      });

      opacitySlider?.addEventListener('input', () => {
        const val = Number(opacitySlider.value);
        document.documentElement.style.setProperty('--card-bg', `rgba(25, 40, 50, ${val})`);
        if (opacityValue) opacityValue.textContent = Math.round(val * 100) + '%';
        saveAppearance({ cardOpacity: val });
      });

      // Upload Custom Image (compressed via canvas max 1600px, 0.75 JPEG)
      $('uploadImageBtn')?.addEventListener('click', () => $('imageFileInput')?.click());
      $('imageFileInput')?.addEventListener('change', () => {
        const file = $('imageFileInput').files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
          const img = new Image();
          img.onload = () => {
            const maxW = 1600;
            const scale = img.width > maxW ? (maxW / img.width) : 1;
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              applyWallpaper(canvas.toDataURL('image/jpeg', 0.75));
            } else {
              applyWallpaper(ev.target.result);
            }
          };
          img.onerror = () => applyWallpaper(ev.target.result);
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });

      // Reset to Default "Misty Valley" & default accents/opacity
      $('resetBgBtn')?.addEventListener('click', () => {
        document.body.style.backgroundColor = '#101820';
        document.body.style.backgroundImage = 'var(--default-bg-image)';
        syncColorSwatches(null);
        document.documentElement.style.setProperty('--accent-title', '#aaf3df');
        document.documentElement.style.setProperty('--accent-dot', '#e8b5ff');
        document.documentElement.style.setProperty('--card-bg', 'rgba(25, 40, 50, .18)');
        if (opacitySlider) opacitySlider.value = '0.18';
        if (opacityValue) opacityValue.textContent = '18%';
        syncAccentSwatches(defaultAccent);
        try {
          localStorage.removeItem('websiteOrganizerThemeSettingsV3');
          localStorage.removeItem(APPEARANCE_KEY);
        } catch (err) {}
      });
    },

    bindPanelResizer() {
      const panel = $('sidePanel');
      const resizer = $('panelResizer');
      if (!panel || !resizer) return;

      const clearMobileSizing = () => {
        if (window.innerWidth >= 900) return;
        for (const element of [panel, resizer]) {
          element.style.removeProperty('width');
          element.style.removeProperty('max-width');
          element.style.removeProperty('right');
        }
      };
      window.addEventListener('resize', clearMobileSizing);
      clearMobileSizing();

      let resizing = false;
      resizer.addEventListener('pointerdown', e => {
        resizing = true;
        resizer.classList.add('is-resizing');
        resizer.setPointerCapture(e.pointerId);
        e.preventDefault();
      });

      resizer.addEventListener('pointermove', e => {
        if (!resizing) return;
        const width = Math.min(520, Math.max(300, Math.round(window.innerWidth - e.clientX)));
        panel.style.width = width + 'px';
        panel.style.maxWidth = '520px';
        resizer.style.right = width + 'px';
      });

      const stopResize = e => {
        if (!resizing) return;
        resizing = false;
        resizer.classList.remove('is-resizing');
        if (resizer.hasPointerCapture?.(e.pointerId)) resizer.releasePointerCapture(e.pointerId);
      };
      resizer.addEventListener('pointerup', stopResize);
      resizer.addEventListener('pointercancel', stopResize);
    },

    // ── Plus Menu Actions ─────────────────────────────────────────────

    bindActionMenu() {
      const plusBtn = $('plusButton');
      const menu = $('actionMenu');

      const openMenu = () => {
        menu.hidden = false;
        requestAnimationFrame(() => menu.classList.add('is-open'));
      };

      const closeMenu = () => {
        menu.classList.remove('is-open');
        setTimeout(() => {
          if (!menu.classList.contains('is-open')) menu.hidden = true;
        }, 200);
      };

      this.closeActionMenu = closeMenu;

      plusBtn?.addEventListener('click', e => {
        e.stopPropagation();
        if (menu.classList.contains('is-open')) closeMenu();
        else openMenu();
      });

            // Click-Outside to Close Category (Requirement 4)
      document.addEventListener('click', e => {
        if (editMode) return;
        if (openCategoryIds.size === 0 && searchAutoOpenIds.size === 0) return;
        if (
          !e.target.closest('.card') &&
          !e.target.closest('.side-panel') &&
          !e.target.closest('.dialog-overlay') &&
          !e.target.closest('.action-area') &&
          !e.target.closest('.search-field-container') &&
          !e.target.closest('.top-nav-grid') &&
          !e.target.closest('.header')
        ) {
          openCategoryIds.clear();
          searchAutoOpenIds.clear();
          UI.render();
        }
      });
      document.addEventListener('click', e => {
        if (!menu.hidden && !menu.contains(e.target) && !plusBtn.contains(e.target)) {
          closeMenu();
        }
      });

      $('newCategoryButton')?.addEventListener('click', () => {
        closeMenu();
        if (window.AuthService) {
          window.AuthService.requireAuth(() => {
            clearInlineEditing();
            UI.enterEditMode();
            draftCategoryActive = true;
            UI.render();
          }, 'Sign in to create categories.');
        }
      });

      $('editModeButton')?.addEventListener('click', () => {
        closeMenu();
        if (window.AuthService) {
          window.AuthService.requireAuth(() => {
            if (editMode) UI.exitEditMode();
            else UI.enterEditMode();
          }, 'Sign in to enter edit mode.');
        }
      });
    },

    enterEditMode() {
      editMode = true;
      document.body.classList.add('edit-mode');
      this.render();
    },

    exitEditMode() {
      editMode = false;
      document.body.classList.remove('edit-mode');
      clearInlineEditing();
      this.render();
    },

    // ── Search & Fallback Engine ──────────────────────────────────────

    bindSearch() {
      const sb = $('siteSearch');
      const clearBtn = $('searchClearBtn');
      const histDrop = $('searchHistoryDropdown');
      const histList = $('searchHistoryList');
      const clearHistBtn = $('clearSearchHistoryBtn');
      if (!sb) return;

      const getHistory = () => {
        try {
          const list = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '[]');
          return Array.isArray(list) ? list : [];
        } catch (e) { return []; }
      };

      const saveQuery = q => {
        const clean = (q || '').trim();
        if (!clean) return;
        const updated = [clean, ...getHistory().filter(item => item.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
        try { localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updated)); } catch (e) {}
      };

      const renderHistory = () => {
        if (!histDrop || !histList) return;
        const items = getHistory();
        if (!items.length || sb.value.trim()) {
          histDrop.hidden = true;
          return;
        }
        histList.replaceChildren();
        items.forEach(term => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'search-history-item';
          const icon = document.createElement('span');
          icon.className = 'emoji-icon';
          icon.textContent = '🕒';
          const label = document.createElement('span');
          label.textContent = term;
          btn.append(icon, label);
          btn.addEventListener('mousedown', e => {
            e.preventDefault();
            sb.value = term;
            histDrop.hidden = true;
            sb.dispatchEvent(new Event('input'));
          });
          histList.append(btn);
        });
        histDrop.hidden = false;
      };

      const updateClearVisibility = () => {
        if (clearBtn) clearBtn.hidden = !sb.value;
      };

      sb.addEventListener('focus', renderHistory);
      sb.addEventListener('blur', () => {
        setTimeout(() => { if (histDrop) histDrop.hidden = true; }, 140);
      });

      clearHistBtn?.addEventListener('mousedown', e => {
        e.preventDefault();
        try { localStorage.removeItem(SEARCH_HISTORY_KEY); } catch (err) {}
        if (histDrop) histDrop.hidden = true;
      });

      sb.addEventListener('input', () => {
        updateClearVisibility();
        if (histDrop) histDrop.hidden = Boolean(sb.value.trim());
        if (!sb.value.trim()) renderHistory();

        const query = sb.value.trim().toLowerCase();
        searchAutoOpenIds.clear();
        if (query) {
          (window.App.categories || []).forEach(cat => {
            if (cat.links.some(l => (l.name && l.name.toLowerCase().includes(query)) || (l.url && l.url.toLowerCase().includes(query)))) {
              searchAutoOpenIds.add(cat.id);
            }
          });
        }
        UI.render();
        document.querySelectorAll('.fallback-query').forEach(el => el.textContent = query);
      });

      sb.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        const raw = sb.value.trim();
        if (!raw) return;
        e.preventDefault();
        saveQuery(raw);
        if (histDrop) histDrop.hidden = true;

        const firstLinkAnchor = document.querySelector('#categories section:not([hidden]) .website-link');
        if (firstLinkAnchor) {
          firstLinkAnchor.click();
        } else {
          window.open(`https://www.google.com/search?q=${encodeURIComponent(raw)}`, '_blank', 'noopener,noreferrer');
        }
      });

      if (clearBtn) {
        clearBtn.addEventListener('click', e => {
          e.preventDefault();
          sb.value = '';
          updateClearVisibility();
          searchAutoOpenIds.clear();
          UI.render();
          sb.focus();
          renderHistory();
        });
      }

      $('searchGoogleBtn')?.addEventListener('click', () => {
        const q = sb.value.trim();
        if (q) {
          saveQuery(q);
          window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
        }
      });

      $('searchEdgeBtn')?.addEventListener('click', () => {
        const q = sb.value.trim();
        if (q) {
          saveQuery(q);
          window.open(`https://www.bing.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
        }
      });
    },

    bindPasteQuickSave() {
      const row = $('unsavedSiteRow');
      const nameEl = $('unsavedSiteName');
      const urlEl = $('unsavedSiteUrl');
      const openBtn = $('quickSaveOpenBtn');
      const dismissBtn = $('dismissUnsavedBtn');
      const overlay = $('quickSaveOverlay');
      const grid = $('categoryPickerGrid');
      const addCatBtn = $('quickAddCatBtn');
      const addCatForm = $('quickAddCatForm');
      const addCatInput = $('quickAddCatInput');

      document.addEventListener('paste', e => {
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;

        const text = (e.clipboardData?.getData('text') || '').trim();
        if (!/^https?:\/\//i.test(text) || !window.App.isValidHttpUrl(text)) return;

        const cleanUrl = window.App.sanitizeHttpUrl(text);
        const duplicate = window.App.findDuplicateLink(cleanUrl);
        if (duplicate) {
          pendingUnsavedSite = null;
          if (row) row.hidden = true;
          UI.showToast(`Already saved in ${duplicate.category.name}`);
          return;
        }
        let siteName = cleanUrl;
        try {
          siteName = new URL(cleanUrl).hostname.replace(/^www\./i, '');
        } catch (err) {}

        pendingUnsavedSite = { name: siteName, url: cleanUrl };
        if (nameEl) nameEl.textContent = siteName;
        if (urlEl) urlEl.textContent = cleanUrl;
        if (row) row.hidden = false;
      });

      dismissBtn?.addEventListener('click', () => {
        pendingUnsavedSite = null;
        if (row) row.hidden = true;
      });

      const renderCategoryChoices = () => {
        if (!grid) return;
        grid.replaceChildren();
        (window.App.categories || []).forEach(cat => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'category-choice-btn';
          btn.textContent = cat.name;
          btn.addEventListener('click', () => {
            if (!pendingUnsavedSite) return;
            cat.links.push({
              id: 'link-' + Date.now(),
              name: pendingUnsavedSite.name,
              url: pendingUnsavedSite.url,
              createdAt: Date.now(),
              description: '',
              history: []
            });
            window.App.saveCategories();
            const savedCat = cat.name;
            const savedName = pendingUnsavedSite.name;
            pendingUnsavedSite = null;
            this.closeModal(overlay);
            if (row) row.hidden = true;
            UI.render();
            UI.showToast(`Saved "${savedName}" to ${savedCat}.`);
          });
          grid.append(btn);
        });
      };

      openBtn?.addEventListener('click', () => {
        if (!pendingUnsavedSite || !overlay) return;
        renderCategoryChoices();
        if (addCatForm) addCatForm.hidden = true;
        this.rememberModalTrigger(overlay, openBtn, () => $('siteSearch'));
        overlay.hidden = false;
      });

      addCatBtn?.addEventListener('click', () => {
        if (!addCatForm || !addCatInput) return;
        addCatForm.hidden = !addCatForm.hidden;
        if (!addCatForm.hidden) {
          addCatInput.value = '';
          addCatInput.focus();
        }
      });

      addCatForm?.addEventListener('submit', e => {
        e.preventDefault();
        const name = addCatInput.value.trim();
        if (!name || !pendingUnsavedSite) return;
        const newCat = {
          id: 'cat-' + Date.now(),
          name,
          links: [{
            id: 'link-' + Date.now(),
            name: pendingUnsavedSite.name,
            url: pendingUnsavedSite.url,
            createdAt: Date.now(),
            description: '',
            history: []
          }]
        };
        window.App.categories.push(newCat);
        window.App.saveCategories();
        pendingUnsavedSite = null;
        addCatForm.hidden = true;
        this.closeModal(overlay);
        if (row) row.hidden = true;
        UI.render();
        UI.showToast(`Created "${name}" and saved link.`);
      });
    },

    // ── System Modals: Link Details, QA Picker, Sync ──────────────────

    bindSystemModals() {
      const overlays = ['qaPickerModal', 'dialogOverlay', 'quickSaveOverlay', 'contactOverlay', 'syncShareOverlay']
        .map(id => $(id))
        .filter(Boolean);
      overlays.forEach(overlay => overlay.addEventListener('click', e => {
        if (e.target === overlay) this.closeModal(overlay);
      }));

      $('qaPickerCloseBtn')?.addEventListener('click', () => this.closeModal($('qaPickerModal')));
      $('dialogCloseBtn')?.addEventListener('click', () => this.closeModal($('dialogOverlay')));
      $('quickSaveCloseBtn')?.addEventListener('click', () => this.closeModal($('quickSaveOverlay')));
      $('contactCloseBtn')?.addEventListener('click', () => this.closeModal($('contactOverlay')));
      $('historyToggleBtn')?.addEventListener('click', () => {
        const listEl = $('dialogHistoryList');
        const arrow = $('historyToggleArrow');
        if (!listEl) return;
        const isHidden = listEl.hidden;
        listEl.hidden = !isHidden;
        if (arrow) arrow.textContent = isHidden ? '▴' : '▾';
      });

      // Section 4: Save & Edit Link Description
      $('dialogSaveDescBtn')?.addEventListener('click', () => {
        if (!activeDialogLink) return;
        const newDesc = ($('dialogDescInput').value || '').trim();
        activeDialogLink.description = newDesc;
        window.App.saveCategories();
        UI.render();

        if (newDesc) {
          $('dialogDescDisplay').textContent = newDesc;
          $('dialogDescDisplay').hidden = false;
          $('dialogDescInputContainer').hidden = true;
        } else {
          $('dialogDescDisplay').hidden = true;
          $('dialogDescInputContainer').hidden = false;
        }
        UI.showToast('Description saved successfully.');
      });

      $('dialogDescDisplay')?.addEventListener('click', () => {
        $('dialogDescDisplay').hidden = true;
        $('dialogDescInputContainer').hidden = false;
        $('dialogDescInput').focus();
      });
      $('syncShareCloseBtn')?.addEventListener('click', () => this.closeModal($('syncShareOverlay')));

      $('contactButton')?.addEventListener('click', () => {
        this.closeActionMenu();
        this.rememberModalTrigger($('contactOverlay'), $('contactButton'), () => $('plusButton'));
        $('contactOverlay').hidden = false;
      });

      $('undoButton')?.addEventListener('click', () => this.performUndo());
    },

    openLinkDetailsDialog(category, link, trigger = document.activeElement) {
      this.rememberModalTrigger($('dialogOverlay'), trigger, () =>
        Array.from(document.querySelectorAll('#categories .website-link')).find(anchor =>
          anchor.getAttribute('href') === link.url &&
          anchor.querySelector('.website-name')?.textContent === link.name));
      activeDialogLink = link;
      $('dialogLinkTitle').textContent = link.name;
      $('dialogUploadedTime').textContent = 'Uploaded: ' + new Date(link.createdAt || Date.now()).toLocaleDateString();

      const desc = (link.description || '').trim();
      $('dialogDescInput').value = desc;

      if (desc) {
        $('dialogDescDisplay').textContent = desc;
        $('dialogDescDisplay').hidden = false;
        $('dialogDescInputContainer').hidden = true;
      } else {
        $('dialogDescDisplay').hidden = true;
        $('dialogDescInputContainer').hidden = false;
      }

      // History & Daily Click Counter (Requirement 6)
      const history = Array.isArray(link.history) ? link.history : [];
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const openedToday = history.filter(ts => new Date(ts).getTime() >= todayStart.getTime()).length;
      const totalCount = history.length;

      const toggleLabel = $('historyToggleLabel');
      if (toggleLabel) {
        toggleLabel.innerHTML = `<span class="emoji-icon">🕒</span> View History (Opened ${openedToday} ${openedToday === 1 ? 'time' : 'times'} today · ${totalCount} total)`;
      }

      const listEl = $('dialogHistoryList');
      const arrow = $('historyToggleArrow');
      if (listEl) {
        listEl.hidden = true;
        listEl.innerHTML = '';
        if (history.length === 0) {
          const li = document.createElement('li');
          li.className = 'dialog-history-item';
          li.style.color = '#94a3b8';
          li.textContent = 'No access history recorded yet.';
          listEl.appendChild(li);
        } else {
          history.slice(0, 15).forEach((ts, idx) => {
            const li = document.createElement('li');
            li.className = 'dialog-history-item';
            const d = new Date(ts);
            const isToday = d.getTime() >= todayStart.getTime();
            li.textContent = `#${idx + 1}: ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}${isToday ? ' (Today)' : ''}`;
            listEl.appendChild(li);
          });
        }
      }
      if (arrow) arrow.textContent = '▾';

      $('dialogOverlay').hidden = false;
    }
  };

  window.UI = UI;

})(window);
