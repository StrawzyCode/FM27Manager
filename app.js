(function () {
  'use strict';

  // --- Pitch Grid Matrix Layout ---
  const PITCH_MATRIX = [
    [null, 'STCL', 'STC', 'STCR', null],
    ['AML', 'AMCL', 'AMC', 'AMCR', 'AMR'],
    ['ML', 'MCL', 'MC', 'MCR', 'MR'],
    ['WBL', 'DMCL', 'DMC', 'DMCR', 'WBR'],
    ['DL', 'DCL', 'DC', 'DCR', 'DR'],
    [null, null, 'GK', null, null]
  ];

  // Display order for anything that lists pitch positions: goalkeeper first, then back to front
  // (defenders, wing-backs / defensive mids, midfield, attacking mids, strikers) and left to right
  // along each line - the order they sit on the pitch, not the order they were clicked in.
  // (Who gets *picked* for which slot still follows the order slots were added; only the
  // display is reordered, so the suggestions themselves never change.)
  const PITCH_ORDER = {};
  PITCH_MATRIX.forEach((row, r) => row.forEach((code, c) => {
    if (code) PITCH_ORDER[code] = (PITCH_MATRIX.length - 1 - r) * 10 + c;
  }));
  function inPitchOrder(items, codeOf) {
    return items.slice().sort((a, b) => (PITCH_ORDER[codeOf(a)] ?? 99) - (PITCH_ORDER[codeOf(b)] ?? 99));
  }

  // --- State ---
  let grid = {};
  let activePosCode = null;
  let squad = null;
  let fullSquad = [];                 // live squad before any hidden players are removed
  let scoutSquad = null;
  let currentTab = 'squadDepth';

  // --- DOM Elements ---
  const el = {
    fmPitchGrid: document.getElementById('fmPitchGrid'),
    clearTacticBtn: document.getElementById('clearTacticBtn'),
    formationNameInput: document.getElementById('formationNameInput'),
    saveFormationBtn: document.getElementById('saveFormationBtn'),
    savedFormationsSelect: document.getElementById('savedFormationsSelect'),
    loadFormationBtn: document.getElementById('loadFormationBtn'),
    deleteFormationBtn: document.getElementById('deleteFormationBtn'),
    formationSaveStatus: document.getElementById('formationSaveStatus'),
    editor: document.getElementById('slotEditor'),
    editorTitle: document.getElementById('editorTitle'),
    editorPosition: document.getElementById('editorPosition'),
    editorRole: document.getElementById('editorRole'),
    removeSlotBtn: document.getElementById('removeSlotBtn'),
    csvInput: document.getElementById('csvInput'),
    fileDrop: document.getElementById('fileDrop'),
    importStatus: document.getElementById('importStatus'),
    scoutCsvInput: document.getElementById('scoutCsvInput'),
    scoutFileDrop: document.getElementById('scoutFileDrop'),
    scoutImportStatus: document.getElementById('scoutImportStatus'),
    emptyState: document.getElementById('emptyState'),
    bestXiPanel: document.getElementById('bestXiPanel'),
    bestXiTable: document.getElementById('bestXiTable'),
    slotPanels: document.getElementById('slotPanels'),
    relatedOnlyToggle: document.getElementById('relatedOnlyToggle'),
    potentialToggle: document.getElementById('potentialToggle'),
    hideInjuredToggle: document.getElementById('hideInjuredToggle'),
    hideInjuredLabel: document.getElementById('hideInjuredLabel'),
    hideInjuredCount: document.getElementById('hideInjuredCount'),
    fitnessToggle: document.getElementById('fitnessToggle'),
    fitnessLabel: document.getElementById('fitnessLabel'),
    tabBtnSquadDepth: document.getElementById('tabBtnSquadDepth'),
    tabBtnTacticalFit: document.getElementById('tabBtnTacticalFit'),
    tabBtnPotential: document.getElementById('tabBtnPotential'),
    tabBtnScouting: document.getElementById('tabBtnScouting'),
    tabSquadDepth: document.getElementById('tabSquadDepth'),
    tabTacticalFit: document.getElementById('tabTacticalFit'),
    tabPotential: document.getElementById('tabPotential'),
    tabScouting: document.getElementById('tabScouting'),
    squadDepthPanel: document.getElementById('squadDepthPanel'),
    depthSummaryGrid: document.getElementById('depthSummaryGrid'),
    squadDepthTable: document.getElementById('squadDepthTable'),
    potentialInfoPanel: document.getElementById('potentialInfoPanel'),
    potentialPanels: document.getElementById('potentialPanels'),
    tabBtnPlayerSearch: document.getElementById('tabBtnPlayerSearch'),
    tabPlayerSearch: document.getElementById('tabPlayerSearch'),
    playerSearchEmptyState: document.getElementById('playerSearchEmptyState'),
    playerSearchPanel: document.getElementById('playerSearchPanel'),
    playerSearchInput: document.getElementById('playerSearchInput'),
    playerSearchResults: document.getElementById('playerSearchResults'),
    playerOverviewPanels: document.getElementById('playerOverviewPanels'),
    tabBtnFinancial: document.getElementById('tabBtnFinancial'),
    tabFinancial: document.getElementById('tabFinancial'),
    financialInfoPanel: document.getElementById('financialInfoPanel'),
    financialEmptyState: document.getElementById('financialEmptyState'),
    financialTableWrap: document.getElementById('financialTableWrap'),
    financialTable: document.getElementById('financialTable'),
    scoutingEmptyState: document.getElementById('scoutingEmptyState'),
    scoutingFiltersBar: document.getElementById('scoutingFiltersBar'),
    scoutSearchInput: document.getElementById('scoutSearchInput'),
    scoutMaxAgeInput: document.getElementById('scoutMaxAgeInput'),
    scoutMinScoreInput: document.getElementById('scoutMinScoreInput'),
    scoutMinPotentialInput: document.getElementById('scoutMinPotentialInput'),
    scoutClearFiltersBtn: document.getElementById('scoutClearFiltersBtn'),
    scoutingPanels: document.getElementById('scoutingPanels'),
    autoRolesBtn: document.getElementById('autoRolesBtn'),
    editorOopRole: document.getElementById('editorOopRole'),
    editorKeyAttrs: document.getElementById('editorKeyAttrs'),
    hiddenSelect: document.getElementById('hiddenSelect'),
    ratingModelSelect: document.getElementById('ratingModelSelect'),
    benchPanel: document.getElementById('benchPanel'),
    benchBody: document.getElementById('benchBody'),
    tabBtnTactics: document.getElementById('tabBtnTactics'),
    tabBtnTeamInfo: document.getElementById('tabBtnTeamInfo'),
    tabBtnYoungsters: document.getElementById('tabBtnYoungsters'),
    tabBtnWorld: document.getElementById('tabBtnWorld'),
    tabBtnMatchLab: document.getElementById('tabBtnMatchLab'),
    tabBtnImport: document.getElementById('tabBtnImport'),
    tabImport: document.getElementById('tabImport'),
    importBody: document.getElementById('importBody'),
    tabTactics: document.getElementById('tabTactics'),
    tabTeamInfo: document.getElementById('tabTeamInfo'),
    tabYoungsters: document.getElementById('tabYoungsters'),
    tabWorld: document.getElementById('tabWorld'),
    tabMatchLab: document.getElementById('tabMatchLab'),
    tacticsBody: document.getElementById('tacticsBody'),
    teamInfoBody: document.getElementById('teamInfoBody'),
    youngstersBody: document.getElementById('youngstersBody'),
    worldBody: document.getElementById('worldBody'),
    matchLabBody: document.getElementById('matchLabBody'),
  };

  // Per-position sort state for the Scouting tab tables - {field: 'score'|'potential', dir: 'asc'|'desc'}
  let scoutSortState = {};

  // Cached scouting rankings (see computeAndRender) and a version bumped whenever the pool is replaced.
  let scoutCache = null;
  let scoutVersion = 0;
  // Each position's table starts with the best 200 rows and grows on request (per position).
  const MAX_SCOUT_ROWS = 200;
  let scoutShown = {};
  // The scouting ranking is the slow part (every pool player against every position), so it only runs
  // while the Scouting tab is open; elsewhere it is just marked out of date and done when you switch.
  let scoutStale = false;

  // Currently selected player on the Player Search tab.
  let searchedPlayer = null;
  // Position Fit table scope: 'all' (every pitch position) or a positionCode from the current tactic grid.
  let positionFitFilter = 'all';

  // --- Helper Methods ---

  // --- Helper Methods ---

  /** The engine options currently set in the toolbar. */
  function rankOptions() {
    const key = el.hiddenSelect ? el.hiddenSelect.value : 'normal';
    const model = el.ratingModelSelect ? el.ratingModelSelect.value : 'blend';
    return {
      factorPotential: el.potentialToggle ? el.potentialToggle.checked : false,
      hidden: HIDDEN_STRENGTH[key] !== undefined ? HIDDEN_STRENGTH[key] : HIDDEN_STRENGTH.normal,
      engineShare: RATING_MODELS[model] !== undefined ? RATING_MODELS[model] : RATING_MODELS.blend,
      ipWeight: 0.5,
    };
  }

  // Impact against CA over the scouting pool: fitted once per pool (scoutVersion changes whenever it is replaced).
  let caModelCache = { version: -1, model: null };
  function poolCaModel() {
    if (!scoutSquad) return null;
    if (caModelCache.version !== scoutVersion) caModelCache = { version: scoutVersion, model: impactCaModel(scoutSquad.players) };
    return caModelCache.model;
  }

  /** Impact above / below what his CA usually brings (0-100 scale), coloured; '—' for keepers and unknowns. */
  function vsCaHtml(player, model) {
    const d = impactVsCa(player, model);
    if (d === null) return '<span style="color:var(--muted-2)">—</span>';
    const cls = d >= 3 ? 'vsca-up' : (d <= -3 ? 'vsca-down' : 'vsca-flat');
    const tip = `Match-engine fit ${d >= 0 ? d.toFixed(1) + ' above' : (-d).toFixed(1) + ' below'} what players with CA ${player.ca} in this pool usually have`;
    return `<span class="vsca ${cls}" title="${esc(tip)}">${d >= 0 ? '+' : ''}${d.toFixed(1)}</span>`;
  }

  /** Match-engine fit (0-100) with the attributes behind it in the tooltip; '—' where it can't be worked out. */
  function impactHtml(player) {
    const f = engineFit20(player);
    if (f === null) return '<span style="color:var(--muted-2)">—</span>';
    const top = engineDrivers(player).slice(0, 6).map(d => `${d.name} ${Math.round(d.value)}`).join(' · ');
    const tip = `Match-engine fit: his attributes weighted by what they were worth in FM27 matches (Fm-Match-Lab). ${top}`;
    return `<span class="score-pill impact-pill" title="${esc(tip)}">${(f * 5).toFixed(1)}</span>`;
  }

  function posLabelOf(code) {
    return POSITION_SLOT_MAP[code] ? POSITION_SLOT_MAP[code].label : code;
  }

  function esc(text) {
    return String(text === undefined || text === null ? '' : text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function famTagHtml(fam) {
    if (!fam) return '';
    const cls = 'fam-' + (fam.tier || 'unknown').toLowerCase();
    const tip = fam.rating ? ` title="Position rating ${fam.rating}/20"` : '';
    return `<span class="fam-tag ${cls}"${tip}>${fam.label || fam.tier}</span>`;
  }

  /** How much his availability moves a rating, with what it is made of in the tooltip. */
  function hiddenTagHtml(r) {
    if (!r || r.hiddenMultiplier === undefined || !r.player) return '';
    const p = hiddenProfile(r.player);
    const pct = (r.hiddenMultiplier - 1) * 100;
    const f = (x) => (x === null ? '—' : (x * 20).toFixed(0));
    const ta = p.tacticalAbility === null ? '—' : p.tacticalAbility;
    const tip = `Availability ${f(p.availability)}/20 (injury proneness, natural fitness) · Tactical ability ${ta}/100 (the game's formula; shown only)`;
    const cls = pct > 0.4 ? 'hid-up' : (pct < -0.4 ? 'hid-down' : 'hid-flat');
    return `<span class="hidden-tag ${cls}" title="${tip}">${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
  }

  function ipOopCell(r) {
    const f = (x) => (x === null || x === undefined ? '—' : x.toFixed(0));
    const eng = r.engineFit === null || r.engineFit === undefined ? '' : `; match-engine fit ${f(r.engineFit)}`;
    return `<span title="Role fit in possession / out of possession (0-100)${eng}">${f(r.ipFit)} / ${f(r.oopFit)}</span>`;
  }

  // Shown beside a name while injured players are still listed (the "Hide injured players" box is off).
  function injuryTagHtml(player) {
    if (!player || !player.injured) return '';
    const why = String(player.injury || 'Injured').replace(/"/g, '&quot;');
    return ` <span class="injury-tag" title="${why}">Injured</span>`;
  }

  // The checkbox only means something on the two squad lists, and only when the data says who is injured.
  function updateInjuredToggle() {
    if (!el.hideInjuredLabel) return;
    const players = squad ? squad.players : [];
    const known = players.some(p => typeof p.injured === 'boolean');
    el.hideInjuredLabel.hidden = !(known && (currentTab === 'squadDepth' || currentTab === 'tacticalFit' || currentTab === 'tactics'));
    if (el.hideInjuredCount) {
      const n = players.filter(p => p.injured).length;
      el.hideInjuredCount.textContent = known ? ` (${n} injured)` : '';
    }
  }

  // --- Today's fitness: condition and match sharpness (live data only; a CSV import doesn't carry them) ---

  function squadHasFitness() {
    return !!(squad && squad.players.some(p => typeof p.condition === 'number'));
  }

  /** Is "Use today's fitness" on, with something for it to use? */
  function useTodaysFitness() {
    return !!(el.fitnessToggle && el.fitnessToggle.checked && squadHasFitness());
  }

  /** The toolbar options for rating our own squad for today's match: rankOptions() plus today's fitness. */
  function squadOptions() {
    return Object.assign(rankOptions(), { fitness: useTodaysFitness() });
  }

  function updateFitnessToggle() {
    if (!el.fitnessLabel) return;
    el.fitnessLabel.hidden = !(squadHasFitness() && ['squadDepth', 'tacticalFit', 'tactics', 'teamInfo'].includes(currentTab));
  }

  // Colours roughly follow the game's own icons: its heart drops from "Excellent" to "Good" at about 86% and to
  // "Fair" below 75%; the sharpness tick needs about 85%, and below 60% it reads "Lacking Sharpness".
  function fitClass(v, ok, low) {
    return v >= ok ? 'fit-ok' : (v >= low ? 'fit-mid' : 'fit-low');
  }

  /** "Condition / sharpness" cell, with what they cost in the tooltip. */
  function fitnessHtml(player) {
    if (!player || typeof player.condition !== 'number') return '<span style="color:var(--muted-2)">—</span>';
    const con = player.condition;
    const shp = typeof player.sharpness === 'number' ? player.sharpness : null;
    const f = fitnessCost(player);
    const cost = f.cost20 >= 0.05
      ? `: costs his team about ${(-f.ppg).toFixed(2)} points per game, like ${f.cost20.toFixed(1)} off every attribute${useTodaysFitness() ? '' : ' (tick "Use today\'s fitness" to count it)'}`
      : ': fully fit';
    const tip = `Condition ${Math.round(con)}% · match sharpness ${shp === null ? '?' : Math.round(shp) + '%'} today${cost}`;
    const shpHtml = shp === null ? '—' : `<span class="${fitClass(shp, 85, 60)}">${Math.round(shp)}%</span>`;
    return `<span class="fit-tag" title="${esc(tip)}"><span class="${fitClass(con, 86, 75)}">${Math.round(con)}%</span> / ${shpHtml}</span>`;
  }

  const FIT_TH = '<th title="Condition / match sharpness today, read from the game">Con / Shp</th>';

  function potentialHtml(val) {
    if (val === null || val === undefined) return '<span style="color:var(--muted-2)">—</span>';
    return `<span class="potential-pill">${val.toFixed(1)}\u2605</span>`;
  }

  // --- Saved Formations (localStorage) ---
  //
  // Keeps every saved tactic grid (position/role/duty per slot) under one
  // JSON blob in localStorage, keyed by whatever name the user gives it.
  // Everything here stays on-device, same as the rest of the app -
  // nothing is ever sent anywhere.
  const FORMATIONS_STORAGE_KEY = 'fm26TacticBuilder.savedFormations';

  function loadSavedFormations() {
    try {
      const raw = localStorage.getItem(FORMATIONS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      return {};
    }
  }

  function writeSavedFormations(formations) {
    try {
      localStorage.setItem(FORMATIONS_STORAGE_KEY, JSON.stringify(formations));
      return true;
    } catch (err) {
      return false;
    }
  }

  function setFormationStatus(text) {
    if (el.formationSaveStatus) el.formationSaveStatus.textContent = text;
  }

  function refreshSavedFormationsSelect(selectName) {
    if (!el.savedFormationsSelect) return;
    const formations = loadSavedFormations();
    const names = Object.keys(formations).sort((a, b) => a.localeCompare(b));

    el.savedFormationsSelect.innerHTML = '<option value="">— Saved formations —</option>';
    names.forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      el.savedFormationsSelect.appendChild(opt);
    });

    if (selectName && names.includes(selectName)) {
      el.savedFormationsSelect.value = selectName;
    }
  }

  function saveCurrentFormation() {
    if (!el.formationNameInput) return;
    const name = el.formationNameInput.value.trim();
    if (!name) {
      setFormationStatus('Enter a name for this formation before saving.');
      return;
    }
    if (Object.keys(grid).length === 0) {
      setFormationStatus('Add at least one position to the pitch before saving.');
      return;
    }

    const formations = loadSavedFormations();
    const overwriting = Object.prototype.hasOwnProperty.call(formations, name);
    if (overwriting && !window.confirm(`"${name}" already exists — overwrite it with the current pitch tactic?`)) {
      return;
    }

    formations[name] = JSON.parse(JSON.stringify(grid));
    const ok = writeSavedFormations(formations);
    setFormationStatus(ok ? `Saved "${name}".` : 'Could not save — browser storage may be full or disabled.');
    if (ok) {
      refreshSavedFormationsSelect(name);
      el.formationNameInput.value = '';
    }
  }

  function loadSelectedFormation() {
    if (!el.savedFormationsSelect) return;
    const name = el.savedFormationsSelect.value;
    if (!name) {
      setFormationStatus('Pick a saved formation to load.');
      return;
    }
    const formations = loadSavedFormations();
    const saved = formations[name];
    if (!saved) {
      setFormationStatus(`Could not find "${name}".`);
      return;
    }
    if (Object.keys(grid).length > 0 && !window.confirm(`Load "${name}"? This replaces your current pitch tactic.`)) {
      return;
    }

    grid = migrateGrid(saved);
    activePosCode = null;
    if (el.editor) el.editor.hidden = true;
    setFormationStatus(`Loaded "${name}".`);
    computeAndRender();
  }

  function deleteSelectedFormation() {
    if (!el.savedFormationsSelect) return;
    const name = el.savedFormationsSelect.value;
    if (!name) {
      setFormationStatus('Pick a saved formation to delete.');
      return;
    }
    if (!window.confirm(`Delete saved formation "${name}"? This can't be undone.`)) return;

    const formations = loadSavedFormations();
    delete formations[name];
    writeSavedFormations(formations);
    setFormationStatus(`Deleted "${name}".`);
    refreshSavedFormationsSelect();
  }

  // --- Pitch Grid Renderer ---

  function renderPitchGrid() {
    if (!el.fmPitchGrid) return;
    el.fmPitchGrid.innerHTML = '';

    PITCH_MATRIX.forEach(row => {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'pitch-row';

      row.forEach(posCode => {
        const cell = document.createElement('div');
        cell.className = 'pitch-cell';

        if (!posCode) {
          cell.classList.add('empty-cell');
        } else {
          const activeSlot = grid[posCode];
          const isSelected = activePosCode === posCode;

          if (activeSlot) {
            cell.classList.add('active-slot');
            if (isSelected) cell.classList.add('selected');

            const role = slotRole(activeSlot);
            cell.title = `${role.ip.name} (in possession) / ${role.oop.name} (out of possession) — ${posLabelOf(posCode)}`;
            cell.innerHTML = `
              <div class="slot-badge">${posCode}</div>
              <div class="slot-name">${role.ip.name}</div>
              <div class="slot-duty">${role.oop.name}</div>
              <div class="slot-pos-label">${posLabelOf(posCode)}</div>
            `;
            cell.addEventListener('click', () => selectSlot(posCode));
          } else {
            cell.classList.add('add-slot');
            cell.innerHTML = `<button type="button" class="btn-add-slot" title="Add ${posCode}">+</button>`;
            cell.addEventListener('click', () => addSlotAt(posCode));
          }
        }

        rowDiv.appendChild(cell);
      });

      el.fmPitchGrid.appendChild(rowDiv);
    });
  }

  // --- Slot Handlers ---

  /** A saved or built-in grid in this version's shape (older saves had one role + a duty per slot). */
  function migrateGrid(saved) {
    const out = {};
    Object.keys(saved || {}).forEach(code => {
      if (POSITION_SLOT_MAP[code]) out[code] = migrateSlot(Object.assign({ positionCode: code }, saved[code]));
    });
    return out;
  }

  function addSlotAt(posCode) {
    grid[posCode] = Object.assign({ positionCode: posCode }, defaultRoleIds(posCode));
    selectSlot(posCode);
    computeAndRender();
  }

  function selectSlot(posCode) {
    activePosCode = posCode;
    const slot = grid[posCode];

    if (!slot) {
      if (el.editor) el.editor.hidden = true;
      renderPitchGrid();
      return;
    }

    if (el.editor) el.editor.hidden = false;
    if (el.editorTitle) el.editorTitle.textContent = `Edit Slot: ${posLabelOf(posCode)}`;

    if (el.editorPosition) {
      el.editorPosition.innerHTML = `<option value="${posCode}">${posLabelOf(posCode)} (${posCode})</option>`;
      el.editorPosition.value = posCode;
    }

    populateRoleSelects(posCode, slot);
    renderPitchGrid();
  }

  /** Fills the two role lists with what FM27 offers at this position, and shows each role's Key attributes. */
  function populateRoleSelects(posCode, slot) {
    const fill = (select, phase, selectedId) => {
      if (!select) return;
      select.innerHTML = '';
      GET_ROLES_FOR_POSITION(posCode, phase).forEach(r => {
        const opt = document.createElement('option');
        opt.value = r.id;
        opt.textContent = r.name;
        if (r.id === selectedId) opt.selected = true;
        select.appendChild(opt);
      });
    };
    fill(el.editorRole, 'ip', slot.ipRoleId);
    fill(el.editorOopRole, 'oop', slot.oopRoleId);
    updateEditorHint(slot);
  }

  function updateEditorHint(slot) {
    if (!el.editorKeyAttrs) return;
    const role = slotRole(slot);
    el.editorKeyAttrs.innerHTML = `<strong>In possession</strong> key attributes: ${role.ip.keyAttrs.join(', ')}.<br><strong>Out of possession</strong> key attributes: ${role.oop.keyAttrs.join(', ')}.`;
  }

  /** Picks, for every slot, the roles that suit the squad's best players for that position. */
  function autoPickRoles() {
    if (!squad || !Object.keys(grid).length) return;
    const options = rankOptions();
    Object.keys(grid).forEach(code => {
      grid[code] = suggestRoles(code, squad.players, options);
    });
    if (activePosCode && grid[activePosCode]) populateRoleSelects(activePosCode, grid[activePosCode]);
    computeAndRender();
  }

  // --- Computation Pipeline ---

  function computeAndRender() {
    renderPitchGrid();

    const activeSlots = Object.values(grid);
    const hideForeign = el.relatedOnlyToggle ? el.relatedOnlyToggle.checked : false;
    const hideInjured = el.hideInjuredToggle ? el.hideInjuredToggle.checked : false;
    const options = rankOptions();
    const squadOpts = squadOptions();            // + today's fitness, for our own squad only
    updateInjuredToggle();
    updateFitnessToggle();

    // --- Main squad (Squad Depth + Tactical Fit tabs) ---
    if (!squad || activeSlots.length === 0) {
      if (el.emptyState) el.emptyState.hidden = false;
      if (el.squadDepthPanel) el.squadDepthPanel.hidden = true;
      if (el.bestXiPanel) el.bestXiPanel.hidden = true;
      if (el.benchPanel) el.benchPanel.hidden = true;
      if (el.slotPanels) el.slotPanels.innerHTML = '';
      if (el.potentialInfoPanel) el.potentialInfoPanel.hidden = true;
      if (el.potentialPanels) el.potentialPanels.innerHTML = '';
    } else {
      if (el.emptyState) el.emptyState.hidden = true;

      const rankedSlots = activeSlots.map(slot => {
        const role = slotRole(slot);
        let ranked = rankPlayersForSlot(slot, role, squad.players, squadOpts);
        if (hideForeign) {
          ranked = ranked.filter(r => !isUnfamiliar(r.familiarity));
        }
        if (hideInjured) {
          ranked = ranked.filter(r => !r.player.injured);
        }
        return { slot, role, ranked };
      });

      if (el.squadDepthPanel) el.squadDepthPanel.hidden = false;
      const depthData = computeSquadDepth(rankedSlots);
      renderSquadDepth(depthData);

      if (el.bestXiPanel) el.bestXiPanel.hidden = false;
      const assignment = greedyBestXI(rankedSlots);
      renderBestXiTable(rankedSlots, assignment);
      renderBench(rankedSlots, assignment, depthData);

      if (el.slotPanels) {
        el.slotPanels.innerHTML = '';
        inPitchOrder(rankedSlots, rs => rs.slot.positionCode).forEach(rs => {
          el.slotPanels.appendChild(buildSlotPanel(rs, 10));
        });
      }

      if (el.potentialInfoPanel) el.potentialInfoPanel.hidden = false;
      if (el.potentialPanels) {
        el.potentialPanels.innerHTML = '';
        inPitchOrder(activeSlots, s => s.positionCode).forEach(slot => {
          const role = slotRole(slot);
          let ranked = rankPlayersForPotential(slot, role, squad.players, options);
          if (hideForeign) {
            ranked = ranked.filter(r => !isUnfamiliar(r.familiarity));
          }
          el.potentialPanels.appendChild(buildPotentialSlotPanel({ slot, role, ranked }, 10));
        });
      }
    }

    // --- Scouting tab: independent of the main squad, only needs a
    // scouting file + at least one active tactic slot ---
    if (!scoutSquad || activeSlots.length === 0) {
      if (el.scoutingEmptyState) {
        el.scoutingEmptyState.hidden = false;
        el.scoutingEmptyState.querySelector('p').textContent = !scoutSquad
          ? 'Import a scouting CSV export on the left to see how those players fit your tactic.'
          : 'Add at least one position to your tactic grid to rank scouted players against it.';
      }
      if (el.scoutingFiltersBar) el.scoutingFiltersBar.hidden = true;
      if (el.scoutingPanels) el.scoutingPanels.innerHTML = '';
    } else {
      if (el.scoutingEmptyState) el.scoutingEmptyState.hidden = true;
      if (el.scoutingFiltersBar) el.scoutingFiltersBar.hidden = false;

      const scoutFilters = readScoutFilters();

      // Ranking a big scouting pool is the expensive part, so cache it and
      // only redo it when the tactic, toggles or the pool itself change -
      // typing in a filter box or re-sorting just re-filters the cached rows.
      const scoutCacheKey = JSON.stringify([
        activeSlots.map(s => [s.positionCode, s.ipRoleId, s.oopRoleId]), hideForeign,
        options.factorPotential, options.hidden, options.engineShare, options.ipWeight, scoutVersion,
      ]);
      const needsRanking = !scoutCache || scoutCache.key !== scoutCacheKey;
      if (needsRanking && currentTab !== 'scouting') {
        scoutStale = true;          // done when the Scouting tab is opened (see switchTab)
      } else {
        scoutStale = false;
        if (needsRanking) {
          scoutCache = {
            key: scoutCacheKey,
            slots: inPitchOrder(activeSlots, s => s.positionCode).map(slot => {
              const role = slotRole(slot);
              const fitRanked = rankPlayersForSlot(slot, role, scoutSquad.players, options);
              const potentialRanked = rankPlayersForPotential(slot, role, scoutSquad.players, options);
              const potentialByPlayer = new Map(potentialRanked.map(r => [r.player, r]));

              let merged = fitRanked.map(r => {
                const pot = potentialByPlayer.get(r.player);
                return {
                  player: r.player,
                  score: r.score,
                  ipFit: r.ipFit,
                  oopFit: r.oopFit,
                  hiddenMultiplier: r.hiddenMultiplier,
                  potentialScore: pot ? pot.score : null,
                  familiarity: r.familiarity,
                  potentialStars: r.potential,
                };
              });

              if (hideForeign) {
                merged = merged.filter(r => !isUnfamiliar(r.familiarity));
              }
              return { slot, role, rows: merged };
            }),
          };
        }

        const rankedScoutSlots = scoutCache.slots.map(c => ({
          slot: c.slot,
          role: c.role,
          ranked: sortScoutRows(applyScoutFilters(c.rows, scoutFilters), c.slot.positionCode),
        }));

        if (el.scoutingPanels) {
          el.scoutingPanels.innerHTML = '';
          rankedScoutSlots.forEach(rs => {
            // Each table shows the best rows (200 to start, more on request); the table
            // scrolls so the panel height stays constant however long it gets.
            el.scoutingPanels.appendChild(buildScoutingSlotPanel(rs));
          });
        }
      }
    }

    renderPlayerSearchTab();
    renderFinancialTab();
    renderExtraTab();
  }

  /** The tabs that are built on demand (they only render while open). */
  function renderExtraTab() {
    if (currentTab === 'tactics') renderTacticAdvisor();
    else if (currentTab === 'teamInfo') renderTeamInfo();
    else if (currentTab === 'youngsters') renderYoungsters();
    else if (currentTab === 'world') renderWorld();
    else if (currentTab === 'matchLab') renderMatchLab();
    else if (currentTab === 'importList') renderImportList();
  }

  // --- View Renderers ---

  function renderSquadDepth(depthData) {
    if (!el.squadDepthTable || !el.depthSummaryGrid) return;

    const totalPossible = depthData.depthSlots.length * 3;
    const getPosLabel = (code) => POSITION_SLOT_MAP[code] ? POSITION_SLOT_MAP[code].label : code;

    const strongestName = depthData.strongestPos 
      ? getPosLabel(depthData.strongestPos.slot.positionCode) + ' (' + depthData.strongestPos.avgScore.toFixed(1) + ')'
      : 'N/A';
    const weakestName = depthData.weakestPos 
      ? getPosLabel(depthData.weakestPos.slot.positionCode) + ' (' + depthData.weakestPos.avgScore.toFixed(1) + ')'
      : 'N/A';

    el.depthSummaryGrid.innerHTML = `
      <div class="depth-summary-card">
        <span class="label">Squad Depth Avg</span>
        <span class="val"><span class="score-pill depth-avg">${depthData.overallAvgScore.toFixed(1)}</span></span>
        <span class="sub">Across all choices</span>
      </div>
      <div class="depth-summary-card">
        <span class="label">Players Assigned</span>
        <span class="val">${depthData.totalAssigned} / ${totalPossible}</span>
        <span class="sub">Unique squad members</span>
      </div>
      <div class="depth-summary-card">
        <span class="label">Strongest Position</span>
        <span class="val" style="font-size:13px;margin-top:4px">${strongestName}</span>
        <span class="sub">Top 3-player average</span>
      </div>
      <div class="depth-summary-card">
        <span class="label">Weakest Position</span>
        <span class="val" style="font-size:13px;margin-top:4px">${weakestName}</span>
        <span class="sub">Lowest 3-player average</span>
      </div>
    `;

    const showFit = squadHasFitness();
    const rows = inPitchOrder(depthData.depthSlots, ds => ds.slot.positionCode).map(ds => {
      const posLabel = getPosLabel(ds.slot.positionCode);
      const roleLabel = ds.role ? ds.role.name : '';

      const playerCell = (r) => {
        if (!r) return '<td class="depth-player-cell"><span style="color:var(--muted-2)">—</span></td>';
        return `
          <td class="depth-player-cell">
            <div class="depth-player-card">
              <div class="p-name">${r.player.info.Player} <span class="p-age">(${r.player.info.Age || '—'})</span>${injuryTagHtml(r.player)}</div>
              <div class="p-meta"><span class="score-pill">${r.score.toFixed(1)}</span> ${famTagHtml(r.familiarity)} ${potentialHtml(r.potential)}${showFit ? ' ' + fitnessHtml(r.player) : ''}</div>
            </div>
          </td>
        `;
      };

      return `
        <tr>
          <td><strong>${posLabel}</strong><br><span style="color:var(--muted);font-size:12px">${roleLabel}</span></td>
          ${playerCell(ds.players[0])}
          ${playerCell(ds.players[1])}
          ${playerCell(ds.players[2])}
          <td><span class="score-pill depth-avg">${ds.avgScore.toFixed(1)}</span></td>
        </tr>
      `;
    }).join('');

    el.squadDepthTable.innerHTML = `
      <thead>
        <tr>
          <th>Position</th>
          <th>1st Choice (Starter)</th>
          <th>2nd Choice (Backup)</th>
          <th>3rd Choice (Rotation)</th>
          <th>Pos. Avg</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    `;
  }

  function renderBestXiTable(gridRanked, assignment) {
    if (!el.bestXiTable) return;
    const showFit = squadHasFitness();
    const rows = inPitchOrder(gridRanked.map((gr, idx) => ({ gr, idx })), x => x.gr.slot.positionCode).map(({ gr, idx }) => {
      const assigned = assignment[idx];
      const posLabel = posLabelOf(gr.slot.positionCode);
      const roleLabel = gr.role ? gr.role.name : '';

      if (!assigned) {
        return `<tr>
          <td><strong>${posLabel}</strong></td>
          <td>${roleLabel}</td>
          <td colspan="${showFit ? 8 : 7}" style="color:var(--muted)">No eligible player available</td>
        </tr>`;
      }

      return `<tr>
        <td><strong>${posLabel}</strong></td>
        <td>${roleLabel}</td>
        <td><strong>${esc(assigned.player.info.Player)}</strong>${injuryTagHtml(assigned.player)}</td>
        <td>${assigned.player.info.Age || '—'}</td>
        ${showFit ? `<td>${fitnessHtml(assigned.player)}</td>` : ''}
        <td><span class="score-pill">${assigned.score.toFixed(1)}</span></td>
        <td>${ipOopCell(assigned)}</td>
        <td>${famTagHtml(assigned.familiarity)}</td>
        <td>${hiddenTagHtml(assigned)}</td>
        <td>${potentialHtml(assigned.potential)}</td>
      </tr>`;
    }).join('');

    el.bestXiTable.innerHTML = `
      <thead>
        <tr>
          <th>Position</th>
          <th>Roles (in / out of possession)</th>
          <th>Suggested Player</th>
          <th>Age</th>
          ${showFit ? FIT_TH : ''}
          <th>Rating</th>
          <th>IP / OOP fit</th>
          <th>Familiarity</th>
          <th title="How much his availability (injury proneness, natural fitness) moves his rating">Avail.</th>
          <th>Potential</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    `;
  }

  function buildSlotPanel(rs, topN) {
    const posLabel = posLabelOf(rs.slot.positionCode);
    const roleName = rs.role ? rs.role.name : '';

    const panel = document.createElement('div');
    panel.className = 'panel slot-detail-panel';

    const showFit = squadHasFitness();
    const topPlayers = rs.ranked.slice(0, topN || 10);
    const tableRows = topPlayers.map((r, i) => `
      <tr>
        <td>#${i + 1}</td>
        <td><strong>${esc(r.player.info.Player)}</strong>${injuryTagHtml(r.player)}</td>
        <td>${r.player.info.Age || '—'}</td>
        ${showFit ? `<td>${fitnessHtml(r.player)}</td>` : ''}
        <td><span class="score-pill">${r.score.toFixed(1)}</span></td>
        <td>${ipOopCell(r)}</td>
        <td>${famTagHtml(r.familiarity)}</td>
        <td>${hiddenTagHtml(r)}</td>
        <td>${potentialHtml(r.potential)}</td>
      </tr>
    `).join('');

    panel.innerHTML = `
      <div class="panel-head">
        <h2>${posLabel} — ${roleName}</h2>
      </div>
      <div class="table-wrap">
        <table class="results-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Player</th>
              <th>Age</th>
              ${showFit ? FIT_TH : ''}
              <th>Score</th>
              <th>IP / OOP fit</th>
              <th>Familiarity</th>
              <th title="How much his availability (injury proneness, natural fitness) moves his rating">Avail.</th>
              <th>Potential</th>
            </tr>
          </thead>
          <tbody>${tableRows || `<tr><td colspan="${showFit ? 9 : 8}">No matching players found</td></tr>`}</tbody>
        </table>
      </div>
    `;
    return panel;
  }

  /** Bench (the nine who cover the most ground) and the rotation XI (each position's second choice). */
  function renderBench(rankedSlots, assignment, depthData) {
    if (!el.benchPanel || !el.benchBody) return;
    el.benchPanel.hidden = false;
    const bench = computeBench(rankedSlots, assignment, 9);
    const showFit = squadHasFitness();

    const benchRows = bench.map((b, i) => `
      <tr>
        <td>S${i + 1}</td>
        <td><strong>${esc(b.player.info.Player)}</strong>${injuryTagHtml(b.player)}</td>
        <td>${b.player.info.Age || '—'}</td>
        ${showFit ? `<td>${fitnessHtml(b.player)}</td>` : ''}
        <td>${posLabelOf(b.slot.positionCode)}</td>
        <td><span class="score-pill">${b.entry.score.toFixed(1)}</span></td>
        <td>${Math.round(b.cover * 100)}% of the starter</td>
        <td>${famTagHtml(b.entry.familiarity)}</td>
      </tr>`).join('');

    const rotRows = inPitchOrder(depthData.depthSlots, ds => ds.slot.positionCode).map(ds => {
      const r = ds.players[1];
      return `<tr>
        <td><strong>${posLabelOf(ds.slot.positionCode)}</strong></td>
        <td>${r ? `<strong>${esc(r.player.info.Player)}</strong>${injuryTagHtml(r.player)}` : '<span style="color:var(--muted-2)">—</span>'}</td>
        <td>${r ? (r.player.info.Age || '—') : ''}</td>
        ${showFit ? `<td>${r ? fitnessHtml(r.player) : ''}</td>` : ''}
        <td>${r ? `<span class="score-pill">${r.score.toFixed(1)}</span>` : ''}</td>
        <td>${r ? famTagHtml(r.familiarity) : ''}</td>
      </tr>`;
    }).join('');

    el.benchBody.innerHTML = `
      <div class="two-col">
        <div>
          <h3 class="sub-h">Bench</h3>
          <div class="table-wrap"><table class="results-table">
            <thead><tr><th></th><th>Player</th><th>Age</th>${showFit ? FIT_TH : ''}<th>Covers</th><th>Rating</th><th>Cover</th><th>Familiarity</th></tr></thead>
            <tbody>${benchRows || `<tr><td colspan="${showFit ? 8 : 7}">Nobody left to name</td></tr>`}</tbody>
          </table></div>
        </div>
        <div>
          <h3 class="sub-h">Rotation XI (second choices)</h3>
          <div class="table-wrap"><table class="results-table">
            <thead><tr><th>Position</th><th>Player</th><th>Age</th>${showFit ? FIT_TH : ''}<th>Rating</th><th>Familiarity</th></tr></thead>
            <tbody>${rotRows}</tbody>
          </table></div>
        </div>
      </div>`;
  }

  // Estimated interest in joining your club: one tag for a transfer, one for a loan (live data only).
  const INTEREST_CLASS = { 'Interested': 'int-3', 'Persuadable': 'int-2', 'Doubtful': 'int-1', 'Not interested': 'int-0', 'Not possible': 'int-x' };
  function interestTagsHtml(p) {
    const t = p.raw['Interest'];
    const l = p.raw['Loan Interest'];
    if (!t && !l) return '<span style="color:var(--muted-2)">—</span>';
    const tag = (kind, letter, v) => v
      ? `<span class="int-tag ${INTEREST_CLASS[v] || 'int-x'}" title="${kind}: ${v.toLowerCase()} (estimate)">${letter} ${esc(v === 'Not interested' ? 'no' : (v === 'Not possible' ? 'n/a' : v.toLowerCase()))}</span>`
      : '';
    return tag('Transfer', 'T', t) + tag('Loan', 'L', l);
  }

  // --- Scouting: filters, sorting, and its own scrollable panel ---

  function readScoutFilters() {
    return {
      search: el.scoutSearchInput ? el.scoutSearchInput.value.trim().toLowerCase() : '',
      maxAge: el.scoutMaxAgeInput && el.scoutMaxAgeInput.value !== '' ? parseInt(el.scoutMaxAgeInput.value, 10) : null,
      minScore: el.scoutMinScoreInput && el.scoutMinScoreInput.value !== '' ? parseFloat(el.scoutMinScoreInput.value) : null,
      minPotential: el.scoutMinPotentialInput && el.scoutMinPotentialInput.value !== '' ? parseFloat(el.scoutMinPotentialInput.value) : null,
    };
  }

  function applyScoutFilters(rows, filters) {
    return rows.filter(r => {
      if (filters.search && !r.player.info.Player.toLowerCase().includes(filters.search)) return false;
      if (filters.maxAge !== null && !isNaN(filters.maxAge)) {
        if (r.player.info.Age === null || r.player.info.Age > filters.maxAge) return false;
      }
      if (filters.minScore !== null && !isNaN(filters.minScore) && r.score < filters.minScore) return false;
      if (filters.minPotential !== null && !isNaN(filters.minPotential)) {
        if (r.potentialScore === null || r.potentialScore < filters.minPotential) return false;
      }
      return true;
    });
  }

  function sortScoutRows(rows, positionCode) {
    const state = scoutSortState[positionCode] || { field: 'score', dir: 'desc' };
    const model = state.field === 'vsca' ? poolCaModel() : null;
    const val = (r) => (state.field === 'potential' ? r.potentialScore
      : state.field === 'impact' ? engineFit20(r.player)
      : state.field === 'vsca' ? impactVsCa(r.player, model) : r.score);
    return [...rows].sort((a, b) => {
      const av = val(a);
      const bv = val(b);
      const aVal = av === null || av === undefined ? -Infinity : av;
      const bVal = bv === null || bv === undefined ? -Infinity : bv;
      return state.dir === 'asc' ? aVal - bVal : bVal - aVal;
    });
  }

  function buildScoutingSlotPanel(rs) {
    const posLabel = POSITION_SLOT_MAP[rs.slot.positionCode]
      ? POSITION_SLOT_MAP[rs.slot.positionCode].label
      : rs.slot.positionCode;
    const roleName = rs.role ? rs.role.name : '';
    const positionCode = rs.slot.positionCode;
    const sortState = scoutSortState[positionCode] || { field: 'score', dir: 'desc' };
    const sortArrow = (field) => (sortState.field === field ? (sortState.dir === 'asc' ? ' ▲' : ' ▼') : '');

    const panel = document.createElement('div');
    panel.className = 'panel slot-detail-panel';

    const rows = rs.ranked;
    // A live-data pool can be thousands of players deep; render the best rows
    // and say so (with buttons for more), rather than building tens of
    // thousands of table rows per position.
    const limit = scoutShown[positionCode] || MAX_SCOUT_ROWS;
    const shown = rows.length > limit ? rows.slice(0, limit) : rows;
    const hasClub = shown.length > 0 && shown[0].player.raw && shown[0].player.raw['Club'] !== undefined;
    const clubCell = (p) => hasClub
      ? `<td>${p.raw['Club'] || '<span style="color:var(--muted-2)">—</span>'}${p.raw['Nation'] ? ` <span style="color:var(--muted)">· ${p.raw['Nation']}</span>` : ''}${p.raw['Work Permit'] === 'Needed' ? ' <span style="color:var(--muted)" title="Needs a work permit for your club (by nationality)">· permit</span>' : ''}</td><td>${p.raw['Transfer Value'] || '—'}</td><td class="int-cell">${interestTagsHtml(p)}</td>`
      : '';
    const caModel = poolCaModel();
    const tableRows = shown.map((r, i) => `
      <tr>
        <td>#${i + 1}</td>
        <td><strong>${r.player.info.Player}</strong></td>
        <td>${r.player.info.Age || '—'}</td>
        <td><span class="score-pill">${r.score.toFixed(1)}</span></td>
        <td>${r.potentialScore !== null ? `<span class="score-pill potential-score">${r.potentialScore.toFixed(1)}</span>` : '<span style="color:var(--muted-2)">—</span>'}</td>
        <td>${impactHtml(r.player)}</td>
        <td>${vsCaHtml(r.player, caModel)}</td>
        <td>${famTagHtml(r.familiarity)}</td>
        <td>${hiddenTagHtml(r)}</td>
        ${clubCell(r.player)}
      </tr>
    `).join('');
    const colCount = hasClub ? 12 : 9;
    const countLabel = rows.length > shown.length
      ? `showing top ${shown.length.toLocaleString()} of ${rows.length.toLocaleString()}`
      : `${rows.length.toLocaleString()} match${rows.length === 1 ? '' : 'es'}`;
    const remaining = rows.length - shown.length;
    const moreButtons = remaining > 0
      ? `<div class="scout-more-row" style="display:flex;gap:8px;align-items:center;padding:8px 2px 0">
           <button type="button" class="btn btn-sm" data-more="200">Show ${Math.min(200, remaining).toLocaleString()} more</button>
           ${remaining > 400 ? `<button type="button" class="btn btn-sm" data-more="1000">Show ${Math.min(1000, remaining).toLocaleString()} more</button>` : ''}
           <span class="hint" style="margin:0">${remaining.toLocaleString()} more below - the Scouting filters above narrow the list instantly</span>
         </div>`
      : '';

    panel.innerHTML = `
      <div class="panel-head">
        <h2>${posLabel} — ${roleName}</h2>
        <span class="hint" style="margin:0">${countLabel}</span>
      </div>
      <div class="table-wrap scroll-table-wrap">
        <table class="results-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Player</th>
              <th>Age</th>
              <th class="sortable-th" data-sort-field="score">Score${sortArrow('score')}</th>
              <th class="sortable-th" data-sort-field="potential">Potential${sortArrow('potential')}</th>
              <th class="sortable-th" data-sort-field="impact" title="Match-engine fit (0-100): his attributes weighted by what they were worth in FM27's match engine (Fm-Match-Lab studies). The engine plays on attributes, not on CA - a high Impact with a modest CA or value is a bargain.">Impact${sortArrow('impact')}</th>
              <th class="sortable-th" data-sort-field="vsca" title="Impact above (+) or below (-) what players of his current ability usually have in this pool. The match engine never reads CA, but CA drives transfer values and wages - so a big plus is a player who is worth more in a match than he will cost.">vs CA${sortArrow('vsca')}</th>
              <th>Familiarity</th>
              <th title="How much his availability (injury proneness, natural fitness) moves his rating">Avail.</th>
              ${hasClub ? '<th>Club · Nation</th><th>Value</th><th title="Estimated interest in joining your club on a transfer (T) and on a loan (L)">Interest</th>' : ''}
            </tr>
          </thead>
          <tbody>${tableRows || `<tr><td colspan="${colCount}">No matching players found</td></tr>`}</tbody>
        </table>
      </div>
      ${moreButtons}
    `;

    panel.querySelectorAll('[data-more]').forEach(btn => {
      btn.addEventListener('click', () => {
        scoutShown[positionCode] = limit + parseInt(btn.getAttribute('data-more'), 10);
        computeAndRender();
      });
    });

    panel.querySelectorAll('.sortable-th').forEach(th => {
      th.addEventListener('click', () => {
        const field = th.getAttribute('data-sort-field');
        const current = scoutSortState[positionCode] || { field: 'score', dir: 'desc' };
        scoutSortState[positionCode] = current.field === field
          ? { field, dir: current.dir === 'asc' ? 'desc' : 'asc' }
          : { field, dir: 'desc' };
        computeAndRender();
      });
    });

    return panel;
  }

  function buildPotentialSlotPanel(rs, topN) {
    const posLabel = POSITION_SLOT_MAP[rs.slot.positionCode]
      ? POSITION_SLOT_MAP[rs.slot.positionCode].label
      : rs.slot.positionCode;
    const roleName = rs.role ? rs.role.name : '';

    const panel = document.createElement('div');
    panel.className = 'panel slot-detail-panel';

    const topPlayers = rs.ranked.slice(0, topN || 10);
    const tableRows = topPlayers.map((r, i) => `
      <tr>
        <td>#${i + 1}</td>
        <td><strong>${r.player.info.Player}</strong></td>
        <td>${r.player.info.Age || '—'}</td>
        <td><span class="score-pill potential-score">${r.score.toFixed(1)}</span></td>
        <td>${r.currentFit.toFixed(1)}</td>
        <td>${r.ceiling !== null ? r.ceiling.toFixed(1) : '—'} ${potentialHtml(r.potential)}</td>
        <td>${famTagHtml(r.familiarity)}</td>
        <td style="color:var(--muted-2)">${r.growthDataCount}/7</td>
      </tr>
    `).join('');

    panel.innerHTML = `
      <div class="panel-head">
        <h2>${posLabel} — ${roleName}</h2>
      </div>
      <div class="table-wrap">
        <table class="results-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Player</th>
              <th>Age</th>
              <th>Potential</th>
              <th>Current Fit</th>
              <th>Ceiling</th>
              <th>Familiarity</th>
              <th>Growth Data</th>
            </tr>
          </thead>
          <tbody>${tableRows || '<tr><td colspan="8">No matching players found</td></tr>'}</tbody>
        </table>
      </div>
    `;
    return panel;
  }

  // --- Player Search tab ---

  function renderPlayerSearchTab() {
    if (!squad) {
      if (el.playerSearchEmptyState) el.playerSearchEmptyState.hidden = false;
      if (el.playerSearchPanel) el.playerSearchPanel.hidden = true;
      if (el.playerOverviewPanels) el.playerOverviewPanels.innerHTML = '';
      searchedPlayer = null;
      return;
    }

    if (el.playerSearchEmptyState) el.playerSearchEmptyState.hidden = true;
    if (el.playerSearchPanel) el.playerSearchPanel.hidden = false;

    // The squad may have been re-imported since a player was selected -
    // drop the selection rather than showing a stale/detached player.
    if (searchedPlayer && !squad.players.includes(searchedPlayer)) searchedPlayer = null;

    renderPlayerSearchResults();
    renderPlayerOverview();
  }

  function renderPlayerSearchResults() {
    if (!el.playerSearchResults || !squad) return;
    const q = el.playerSearchInput ? el.playerSearchInput.value.trim().toLowerCase() : '';
    const matches = squad.players
      .filter(p => !q || p.info.Player.toLowerCase().includes(q))
      .slice(0, 15);

    el.playerSearchResults.innerHTML = '';
    if (matches.length === 0) {
      el.playerSearchResults.innerHTML = '<p class="hint">No players match.</p>';
      return;
    }

    matches.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'player-search-result' + (searchedPlayer === p ? ' active' : '');
      btn.innerHTML = `<strong>${p.info.Player}</strong><span style="color:var(--muted)">${p.info.Age || '—'} · ${p.info.Position || '—'}</span>`;
      btn.addEventListener('click', () => {
        searchedPlayer = p;
        renderPlayerSearchResults();
        renderPlayerOverview();
      });
      el.playerSearchResults.appendChild(btn);
    });
  }

  function renderPlayerOverview() {
    if (!el.playerOverviewPanels) return;
    el.playerOverviewPanels.innerHTML = '';
    if (!searchedPlayer) return;

    const p = searchedPlayer;
    const ability = typeof getStarRating === 'function' ? getStarRating(p, 'Ability') : null;
    const potential = typeof getStarRating === 'function' ? getStarRating(p, 'Potential') : null;

    const summaryPanel = document.createElement('div');
    summaryPanel.className = 'panel';
    summaryPanel.innerHTML = `
      <div class="panel-head">
        <h2>${p.info.Player}</h2>
      </div>
      <div class="player-overview-summary">
        <div><span class="label">Age</span><span class="val">${p.info.Age || '—'}</span></div>
        <div><span class="label">Position</span><span class="val">${p.info.Position || '—'}</span></div>
        <div><span class="label">Ability</span><span class="val">${potentialHtml(ability)}</span></div>
        <div><span class="label">Potential</span><span class="val">${potentialHtml(potential)}</span></div>
      </div>
    `;
    el.playerOverviewPanels.appendChild(summaryPanel);
    el.playerOverviewPanels.appendChild(buildAttributesPanel(p));
    el.playerOverviewPanels.appendChild(buildEnginePanel(p));
    el.playerOverviewPanels.appendChild(buildHiddenPanel(p));
    el.playerOverviewPanels.appendChild(buildPositionOverviewPanel(p));
  }

  function buildAttributesPanel(player) {
    const panel = document.createElement('div');
    panel.className = 'panel';

    const categories = typeof ATTRIBUTE_CATEGORIES === 'object' ? ATTRIBUTE_CATEGORIES : {};
    const sections = Object.keys(categories).map(catName => {
      const attrs = categories[catName]
        .map(name => ({ name, val: getAttributeValue(player, name) }))
        .filter(a => a.val !== null);
      if (attrs.length === 0) return '';

      const items = attrs.map(a => `
        <div class="attr-item">
          <span class="attr-name">${a.name}</span>
          <span class="attr-val">${a.val}</span>
        </div>
      `).join('');
      return `<div class="attr-category"><h3>${catName}</h3><div class="attr-grid">${items}</div></div>`;
    }).filter(Boolean).join('');

    panel.innerHTML = `
      <div class="panel-head"><h2>Attributes</h2></div>
      ${sections || '<p class="hint">No attribute columns found for this player in the import.</p>'}
    `;
    return panel;
  }

  function buildPositionOverviewPanel(player) {
    const panel = document.createElement('div');
    panel.className = 'panel';
    const options = rankOptions();

    // Only positions currently on the tactic grid - lets you narrow the survey down to "how do they fit MY
    // tactic" using the exact roles set for that slot, instead of the generic best-role-in-the-group comparison.
    const activeSlots = Object.values(grid);
    if (positionFitFilter !== 'all' && !activeSlots.some(s => s.positionCode === positionFitFilter)) {
      positionFitFilter = 'all'; // the selected slot was removed from the tactic since - fall back
    }

    const slotOptions = inPitchOrder(activeSlots, s => s.positionCode).map(slot => {
      const role = slotRole(slot);
      const selected = positionFitFilter === slot.positionCode ? ' selected' : '';
      return `<option value="${slot.positionCode}"${selected}>${posLabelOf(slot.positionCode)} — ${role.name}</option>`;
    }).join('');

    let rows, hint;
    if (positionFitFilter === 'all') {
      hint = 'The best in-possession and out-of-possession role in every position group on the pitch, highest first — regardless of what\'s currently on your tactic grid.';
      const overview = computePlayerPositionOverview(player, options);
      rows = overview.map(o => {
        if (o.score === null) {
          return `<tr><td>${o.label}</td><td colspan="5" style="color:var(--muted)">No attribute data for this position</td></tr>`;
        }
        return `
          <tr>
            <td>${o.label}</td>
            <td>${o.role.ip.name}</td>
            <td>${o.role.oop.name}</td>
            <td><span class="score-pill">${o.score.toFixed(1)}</span></td>
            <td>${o.potentialScore !== null ? `<span class="score-pill potential-score">${o.potentialScore.toFixed(1)}</span>` : '—'}</td>
            <td>${famTagHtml(o.familiarity)}</td>
          </tr>
        `;
      }).join('');
    } else {
      hint = 'Fit for the exact in- and out-of-possession roles set in this tactic slot.';
      const slot = activeSlots.find(s => s.positionCode === positionFitFilter);
      const role = slotRole(slot);
      const fitResult = calculateSlotScore(player, slot, options);
      const potentialResult = calculatePotentialScore(player, slot, options);
      rows = fitResult.score === null
        ? `<tr><td>${posLabelOf(slot.positionCode)}</td><td colspan="5" style="color:var(--muted)">No attribute data for these roles</td></tr>`
        : `
          <tr>
            <td>${posLabelOf(slot.positionCode)}</td>
            <td>${role.ip.name}</td>
            <td>${role.oop.name}</td>
            <td><span class="score-pill">${fitResult.score.toFixed(1)}</span></td>
            <td>${potentialResult.score !== null ? `<span class="score-pill potential-score">${potentialResult.score.toFixed(1)}</span>` : '—'}</td>
            <td>${famTagHtml(fitResult.familiarity)}</td>
          </tr>
        `;
    }

    panel.innerHTML = `
      <div class="panel-head">
        <h2>Position Fit</h2>
        <select id="positionFitFilterSelect">
          <option value="all"${positionFitFilter === 'all' ? ' selected' : ''}>All Positions</option>
          ${slotOptions}
        </select>
      </div>
      <p class="hint">${hint}</p>
      <div class="table-wrap">
        <table class="results-table">
          <thead><tr><th>Position</th><th>In possession</th><th>Out of possession</th><th>Fit</th><th>Potential</th><th>Familiarity</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="6">No data</td></tr>'}</tbody>
        </table>
      </div>
    `;

    const select = panel.querySelector('#positionFitFilterSelect');
    if (select) {
      select.addEventListener('change', (e) => {
        positionFitFilter = e.target.value;
        renderPlayerOverview();
      });
    }

    return panel;
  }

  /** The hidden attributes and personality, and the estimates of FM27's Tactical Understanding / Player Buy-In
   * they feed - the part of a rating the visible attributes don't show. */
  function buildHiddenPanel(player) {
    const panel = document.createElement('div');
    panel.className = 'panel';
    const p = hiddenProfile(player);
    const v = vecOf(player);
    const at = (n) => { const x = v[ATTR_INDEX[attrKey(n)]]; return x === x ? x : null; };
    const num = (x) => (x === null || x === undefined ? '—' : (Math.round(x * 10) / 10).toString());
    const item = (name, val) => `<div class="attr-item"><span class="attr-name">${name}</span><span class="attr-val">${num(val)}</span></div>`;
    const pers = ['Adaptability', 'Ambition', 'Loyalty', 'Pressure', 'Professionalism', 'Sportsmanship', 'Temperament', 'Controversy']
      .map(n => item(n, getAttributeValue(player, n))).join('');
    const hid = ['Consistency', 'Important Matches', 'Injury Proneness', 'Versatility', 'Natural Fitness', 'Dirtiness', 'Determination']
      .map(n => item(n, at(n))).join('');
    const est = (label, x, tip) => `<div class="attr-item" title="${tip}"><span class="attr-name">${label}</span><span class="attr-val">${x === null ? '—' : (x * 20).toFixed(1)}</span></div>`;
    const ta = p.tacticalAbility;
    const strength = rankOptions().hidden;
    const mult = hiddenMultiplier(player, strength);
    panel.innerHTML = `
      <div class="panel-head"><h2>Hidden profile</h2><span class="hint" style="margin:0">Effect on his ratings: <strong>${mult >= 1 ? '+' : ''}${((mult - 1) * 100).toFixed(1)}%</strong> at the current "Availability" setting</span></div>
      <div class="attr-category"><h3>Personality</h3><div class="attr-grid">${pers}</div></div>
      <div class="attr-category"><h3>Hidden attributes</h3><div class="attr-grid">${hid}</div></div>
      <div class="attr-category"><h3>What the game makes of them</h3><div class="attr-grid">
        <div class="attr-item" title="The game's own Player Tactical Ability: the median of Anticipation, Decisions, Composure, Concentration and Versatility, minus 1, times 100/19 (decoded by Fm-Match-Lab, exact). It feeds his tactical familiarity, but only through the median: raising one of the five helps only if it moves the median."><span class="attr-name">Tactical ability (0-100)</span><span class="attr-val">${ta === null ? '—' : ta}</span></div>
        ${est('Availability (out of 20)', p.availability, 'Injury proneness and natural fitness: how often he is fit and sharp. The only hidden factor that moves his rating.')}
        ${est('Player buy-in (estimate, out of 20)', p.buyIn, 'Professionalism, adaptability, loyalty, temperament, determination. The game shows buy-in on its Tactical Effectiveness screen, but the match showed no effect from it.')}
      </div></div>
      <p class="hint" style="margin-top:8px">Fm-Match-Lab replayed real FM27 matches thousands of times: consistency, important matches, determination, buy-in, current ability and most personality fields made no measurable difference in a match, and Natural Fitness isn't read during one (it governs recovery between matches). So only availability moves his rating; the rest is here for information.</p>
    `;
    return panel;
  }

  /** What the match engine rewards in him: his match-engine fit and the attributes behind it (Fm-Match-Lab). */
  function buildEnginePanel(player) {
    const panel = document.createElement('div');
    panel.className = 'panel';
    const f = engineFit20(player);
    const rows = engineDrivers(player).map(d => {
      const per5 = ENGINE_PPG[d.name] !== undefined ? ENGINE_PPG[d.name] * 5 / 11 * 38 : null;
      const capped = d.cap && d.value > d.cap ? ` <span class="muted-inline" title="Stops paying above ${d.cap}: it counted with real squads but not around 12 (Study 2) or above 12 in season tests">(counts to ${d.cap})</span>` : '';
      return `<tr><td>${esc(d.name)}</td><td><strong>${d.value.toFixed(1)}</strong>${capped}</td><td>${(d.weight * 100).toFixed(1)}</td>
        <td>${per5 === null ? '—' : `${per5 >= 0 ? '+' : ''}${per5.toFixed(1)}`}</td></tr>`;
    }).join('');
    panel.innerHTML = `
      <div class="panel-head"><h2>Match engine</h2><span class="hint" style="margin:0">Match-engine fit: <strong>${f === null ? '—' : (f * 5).toFixed(1)}</strong> / 100</span></div>
      <p class="hint">The attributes that moved results in FM27's own match engine (Fm-Match-Lab: ten real matches replayed 300 times per attribute). "Weight" is the xG difference per game for a whole team per point (×100); "+5 for him" is roughly what five more points on this one player would be worth over a 38-game season, in league points. Everything not listed - Passing, Technique, First Touch, Crossing, Tackling, Marking, Positioning, Decisions, Teamwork, Flair... - showed no clear effect.</p>
      <div class="table-wrap"><table class="results-table">
        <thead><tr><th>Attribute</th><th>His value</th><th>Weight</th><th title="League points over a 38-game season from +5 on this attribute for this one starter (the whole-team effect / 11)">+5 for him</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>`;
    return panel;
  }

  // --- Financial tab ---

  function renderFinancialTab() {
    if (!squad) {
      if (el.financialInfoPanel) el.financialInfoPanel.hidden = true;
      if (el.financialTableWrap) el.financialTableWrap.hidden = true;
      if (el.financialEmptyState) {
        el.financialEmptyState.hidden = false;
        el.financialEmptyState.querySelector('p').textContent = 'Import a squad CSV export to see sellable players.';
      }
      return;
    }

    if (el.financialInfoPanel) el.financialInfoPanel.hidden = false;

    const activeSlots = Object.values(grid);
    const rankedSlots = activeSlots.map(slot => {
      const role = slotRole(slot);
      const ranked = rankPlayersForSlot(slot, role, squad.players, rankOptions());
      return { slot, role, ranked };
    });

    const candidates = typeof computeSellCandidates === 'function' ? computeSellCandidates(rankedSlots, squad.players) : [];

    if (candidates.length === 0) {
      if (el.financialEmptyState) {
        el.financialEmptyState.hidden = false;
        el.financialEmptyState.querySelector('p').textContent = 'No surplus players found — everyone in your squad is a starter or backup somewhere in your tactic.';
      }
      if (el.financialTableWrap) el.financialTableWrap.hidden = true;
      return;
    }

    if (el.financialEmptyState) el.financialEmptyState.hidden = true;
    if (el.financialTableWrap) el.financialTableWrap.hidden = false;

    const rows = candidates.map(c => {
      const bf = c.bestFit;
      const posLabel = bf && POSITION_SLOT_MAP[bf.positionCode] ? POSITION_SLOT_MAP[bf.positionCode].label : (bf ? bf.positionCode : null);
      const bestFitCell = bf
        ? `${posLabel} — ${bf.role.name} <span class="score-pill" style="margin-left:6px">${bf.score.toFixed(1)}</span> ${famTagHtml(bf.familiarity)}`
        : '<span style="color:var(--muted-2)">Not ranked in any active slot</span>';
      return `
        <tr>
          <td><strong>${c.player.info.Player}</strong></td>
          <td>${c.player.info.Age || '—'}</td>
          <td>${c.player.info.Position || '—'}</td>
          <td>${c.valueRaw ? c.valueRaw : '<span style="color:var(--muted-2)">—</span>'}</td>
          <td>${bestFitCell}</td>
        </tr>
      `;
    }).join('');

    if (el.financialTable) {
      el.financialTable.innerHTML = `
        <thead>
          <tr>
            <th>Player</th>
            <th>Age</th>
            <th>Position</th>
            <th>Value</th>
            <th>Best Fit (active tactic)</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      `;
    }
  }

  // --- Tactic Advisor, Team Info, Youngsters and World tabs ---

  let gameDate = null;                 // the game's "today", from the live data (null for CSV imports)
  let youngMaxAge = 21;
  let advisorResults = [];
  const worldState = { kind: 'best', position: '', nation: '', maxAge: '', rows: null, status: '', loading: false };

  function parseDmy(text) {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text || '');
    return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : null;
  }

  /** Months from the game's today to a dd/mm/yyyy date (null when either is unknown). */
  function monthsUntil(text) {
    const d = parseDmy(text);
    if (!d || !gameDate) return null;
    return (d - gameDate) / (30.44 * 86400000);
  }

  function emptyNote(text) {
    return `<div class="empty-state"><p>${text}</p></div>`;
  }

  function miniTable(headers, rows, emptyText) {
    return `<div class="table-wrap"><table class="results-table">
      <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${rows.join('') || `<tr><td colspan="${headers.length}" style="color:var(--muted)">${emptyText || 'Nobody'}</td></tr>`}</tbody>
    </table></div>`;
  }

  function nameCell(p) {
    return `<strong>${esc(p.info.Player)}</strong>${injuryTagHtml(p)}`;
  }

  function median(values) {
    if (!values.length) return 0;
    const s = values.slice().sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  }

  /** The XI and bench for the current tactic (or the best by ability when no tactic is set up yet). */
  function squadContext() {
    if (!squad || !squad.players.length) return null;
    const options = squadOptions();
    const players = squad.players;
    const slots = Object.values(grid);
    let xi, bench, ev = null;
    if (slots.length >= 8) {
      ev = evaluateFormation(slots, players, options);
      xi = ev.assignment.filter(Boolean).map(r => r.player);
      bench = computeBench(ev.rankedSlots, ev.assignment, 9).map(b => b.player);
    } else {
      const byCa = players.slice().sort((a, b) => (b.ca || 0) - (a.ca || 0));
      xi = byCa.slice(0, 11);
      bench = byCa.slice(11, 20);
    }
    return { players, options, ev, slots, xi, bench, xiIds: new Set(xi.map(playerId)), benchIds: new Set(bench.map(playerId)) };
  }

  // --- Tactic Advisor: which formation suits this squad best? ---

  function renderTacticAdvisor() {
    const box = el.tacticsBody;
    if (!box) return;
    if (!squad || !squad.players.length) {
      box.innerHTML = emptyNote('Scan the game (or import a squad) to see which tactic suits your players best.');
      return;
    }
    const options = rankOptions();
    const hideInjured = el.hideInjuredToggle ? el.hideInjuredToggle.checked : false;
    const players = hideInjured ? squad.players.filter(p => !p.injured) : squad.players;

    const candidates = [];
    const current = Object.values(grid);
    if (current.length >= 8) candidates.push({ name: 'Your pitch tactic', source: 'current', slots: current });
    const saved = loadSavedFormations();
    Object.keys(saved).sort((a, b) => a.localeCompare(b)).forEach(name => {
      const slots = Object.values(migrateGrid(saved[name]));
      if (slots.length >= 8) candidates.push({ name, source: 'saved', slots });
    });
    PRESET_FORMATIONS.forEach(f => {
      candidates.push({ name: f.name, source: 'preset', slots: f.codes.map(code => suggestRoles(code, players, options)) });
    });

    const fitness = useTodaysFitness();
    const evalOptions = Object.assign({}, options, { fitness });       // the XI for today's match
    advisorResults = candidates.map(c => {
      const ev = evaluateFormation(c.slots, players, evalOptions);
      return { c, ev, score: c.slots.length ? ev.total / c.slots.length : 0 };
    }).sort((a, b) => b.score - a.score);

    const best = advisorResults.length ? advisorResults[0].score : 0;
    const mine = advisorResults.find(r => r.c.source === 'current');
    // One point of XI rating (0-100) is 0.2 attribute points for each of the eleven, about 0.07 points a game by the
    // studies' values - a rough guide, closest to the truth with "Ratings: Match engine".
    const ppgPerRating = 0.2 * STARTER_PPG_PER_POINT * 11;
    const vsMine = (r) => {
      if (!mine || r === mine) return '';
      const d = (r.score - mine.score) * ppgPerRating;
      return `<br><span class="muted-inline" title="Rough estimate from the XI rating once the new tactic is fully trained; until then an untrained tactic costs about 0.4 points a game">${d >= 0 ? '+' : ''}${d.toFixed(2)} pts/game vs yours</span>`;
    };
    const sourceLabel = { current: 'on your pitch', saved: 'saved formation', preset: 'preset, best roles for your squad' };
    const rows = advisorResults.map((r, i) => {
      const xi = inPitchOrder(r.ev.assignment.map((a, idx) => ({ a, slot: r.c.slots[idx] })), x => x.slot.positionCode)
        .map(x => `<div>${posLabelOf(x.slot.positionCode)} <span class="muted-inline">${slotRole(x.slot).name}</span> — ${x.a ? `<strong>${esc(x.a.player.info.Player)}</strong> <span class="score-pill">${x.a.score.toFixed(1)}</span> ${famTagHtml(x.a.familiarity)}` : '<span style="color:var(--muted)">nobody</span>'}</div>`).join('');
      const weak = r.ev.weakest ? `${posLabelOf(r.ev.weakest.slot.positionCode)} — ${esc(r.ev.weakest.player.info.Player)} (${r.ev.weakest.score.toFixed(1)})` : '—';
      return `<tr>
        <td>#${i + 1}</td>
        <td><strong>${esc(r.c.name)}</strong><br><span class="muted-inline">${sourceLabel[r.c.source]}</span></td>
        <td><span class="score-pill">${r.score.toFixed(1)}</span> <span class="muted-inline">${r.score >= best ? 'best' : `${(r.score - best).toFixed(1)}`}</span>${vsMine(r)}</td>
        <td>${weak}</td>
        <td><details><summary>XI</summary><div class="xi-list">${xi}</div></details></td>
        <td><button type="button" class="btn btn-sm" data-use="${i}">Use on pitch</button></td>
      </tr>`;
    }).join('');

    box.innerHTML = `
      <div class="panel">
        <div class="panel-head"><h2>Tactic Advisor</h2></div>
        <p class="hint">Every formation scored by the best XI your squad can field in it (average rating of the eleven, with availability and position familiarity counted). Presets use the in- and out-of-possession roles that suit your squad best; your pitch tactic and saved formations keep the roles you chose. Injured players are ${hideInjured ? 'left out' : 'included (tick "Hide injured players" to leave them out)'}.${fitness ? ' Today\'s condition and match sharpness are counted.' : ''}</p>
        <p class="hint"><strong>Before switching</strong> (Fm-Match-Lab, FM27's own engine): familiarity follows an S-curve. Below about 20 in the tactical areas a team loses about a third of a point a game; from about 50 it gains 0.2-0.3 and goes no higher (90 and 100 play identically). From untrained to learned is worth about half a point a game - as much as +7 Pace for the whole squad. Training counts twice as much as playing matches with it, and it fades between sessions (about half after three weeks), so train the tactic as a whole and keep at it; raising one area on its own buys almost nothing. A small gain on paper isn't worth a switch mid-season. When tactics play each other on equal terms, a tactic's overall strength predicts its results against any style - there is no rock-paper-scissors - so changing tactic for each opponent buys little. See the <a href="#" data-goto="matchLab">Match Lab</a> tab for the tactic league and the in-match tweaks.</p>
        <div class="table-wrap"><table class="results-table">
          <thead><tr><th></th><th>Formation</th><th>XI rating</th><th>Weakest link</th><th>Lineup</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>`;

    box.querySelectorAll('[data-use]').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = advisorResults[parseInt(btn.getAttribute('data-use'), 10)];
        if (!r) return;
        const g = {};
        r.c.slots.forEach(s => { g[s.positionCode] = Object.assign({}, s); });
        grid = g;
        activePosCode = null;
        if (el.editor) el.editor.hidden = true;
        switchTab('tacticalFit');
        computeAndRender();
      });
    });
  }

  // --- Team Info: what the match engine says about this squad (Fm-Match-Lab) ---

  const SEASON_GAMES = 38;
  const ENGINE_TOP = ['Pace', 'Acceleration', 'Jumping Reach', 'Stamina', 'Anticipation', 'Dribbling', 'Concentration'];

  function engineInsightsHtml(ctx) {
    const pts = (ppg) => (ppg * SEASON_GAMES).toFixed(1);
    const attrOf = (p, n) => { const x = vecOf(p)[ATTR_INDEX[attrKey(n)]]; return x === x ? x : null; };

    // 1. starters out of position
    let posBlock;
    if (!ctx.ev) {
      posBlock = '<p class="hint">Set up your tactic on the pitch (8+ positions) to check your XI.</p>';
    } else {
      const rows = [];
      ctx.ev.assignment.forEach((r, i) => {
        if (!r || !r.familiarity || r.familiarity.cost20 === undefined || r.familiarity.rating >= 20) return;
        const ppg = r.familiarity.cost20 * STARTER_PPG_PER_POINT;
        rows.push({ r, slot: ctx.slots[i], ppg });
      });
      rows.sort((a, b) => b.ppg - a.ppg);
      const total = rows.reduce((s, x) => s + x.ppg, 0);
      posBlock = `<p class="hint">Starters below Natural in their slot. In the studies, capping a team's starters at 15 cost 0.26 points a game and at 10 cost 0.85; this is that cost per player (a rough guide).</p>
        ${miniTable(['Slot', 'Player', 'Rating', 'Cost / season'], rows.map(x => `<tr><td>${posLabelOf(x.slot.positionCode)}</td><td>${nameCell(x.r.player)}</td><td>${famTagHtml(x.r.familiarity)} ${x.r.familiarity.rating}/20</td><td>${x.ppg < 0.0005 ? 'tiny' : `≈ ${pts(x.ppg)} pts`}</td></tr>`), 'Everyone in your XI plays a natural position')}
        ${rows.length ? `<p class="hint" style="margin-top:6px">All together: ≈ ${pts(total)} league points over a season.</p>` : ''}`;
    }

    // 2. the XI on the attributes the engine rewards most
    const xi = ctx.xi;
    const attrRows = ENGINE_TOP.map(n => {
      const vals = xi.map(p => ({ p, v: attrOf(p, n) })).filter(x => x.v !== null);
      if (!vals.length) return '';
      const avg = vals.reduce((s, x) => s + x.v, 0) / vals.length;
      const low = vals.reduce((a, b) => (b.v < a.v ? b : a));
      const perPt = ENGINE_PPG[n] || 0;
      return `<tr><td>${n}</td><td><strong>${avg.toFixed(1)}</strong></td><td>${esc(low.p.info.Player)} <span class="muted-inline">${low.v.toFixed(0)}</span></td>
        <td>${pts(perPt * 5)}</td></tr>`;
    }).join('');
    const xiImpact = xi.map(engineFit20).filter(x => x !== null);
    const impactAvg = xiImpact.length ? xiImpact.reduce((a, b) => a + b, 0) / xiImpact.length * 5 : null;

    // 3. the goalkeeper's kicking
    let gkNote = '';
    const gkSlot = ctx.ev ? ctx.ev.assignment.find((r, i) => r && ctx.slots[i].positionCode === 'GK') : null;
    const gk = gkSlot ? gkSlot.player : null;
    const kick = gk ? attrOf(gk, 'Kicking') : null;
    if (kick !== null && Math.round(kick) >= 15) {
      gkNote = `<p class="hint" style="margin-top:6px"><strong>${esc(gk.info.Player)}</strong> has Kicking ${kick.toFixed(0)}. Goalkeeper Kicking was the one attribute with a clearly negative effect (−0.12 xG difference per +5, with real squads only): long kicks may skip the build-up a tactic relies on. If you play out from the back, short distribution is worth a try.</p>`;
    }

    return `
      <div class="panel">
        <div class="panel-head"><h2>What the match engine rewards</h2><span class="hint" style="margin:0">from <a href="https://github.com/caiograco289/Fm-Match-Lab" target="_blank" rel="noopener">Fm-Match-Lab</a>: real FM27 matches replayed on the game's own engine - the evidence is on the <a href="#" data-goto="matchLab">Match Lab</a> tab</span></div>
        ${fitnessTodayHtml(ctx)}
        <div class="info-grid">
          <div><h3>Out of position in your XI</h3>${posBlock}</div>
          <div><h3>Your XI on the top attributes</h3>
            <p class="hint">Average of your XI${impactAvg !== null ? ` (match-engine fit ${impactAvg.toFixed(1)})` : ''}, its weakest starter, and what +5 on that attribute for the whole XI was worth over a season.</p>
            ${miniTable(['Attribute', 'XI avg', 'Weakest', '+5 for XI (pts/season)'], attrRows ? [attrRows] : [], 'No attribute data')}
            ${gkNote}
          </div>
        </div>
        <p class="hint" style="margin-top:6px">All from one club's matches (a promoted Premier League side against mostly stronger teams); a dominant team may see different sizes. Season figures are rough: per-game effects × ${SEASON_GAMES}.</p>
      </div>`;
  }

  /** Who is tired or rusty today, what it costs, and who needs minutes (live data: condition and sharpness). */
  function fitnessTodayHtml(ctx) {
    if (!squadHasFitness()) return '';
    const pct = (v) => (typeof v === 'number' ? Math.round(v) + '%' : '—');
    const xiRows = ctx.xi.map(p => ({ p, f: fitnessCost(p) }))
      .filter(x => x.f.ppg < -0.005).sort((a, b) => a.f.ppg - b.f.ppg);
    const advice = (p) => {
      const tired = typeof p.condition === 'number' && p.condition < 90;
      const rusty = typeof p.sharpness === 'number' && p.sharpness < 75;
      return tired && rusty ? 'tired and rusty: rest him if the bench is close' : tired ? 'tired: rest him if you can' : rusty ? 'short of sharpness: minutes, but not at any cost' : 'slightly below full fitness';
    };
    const xiTotal = xiRows.reduce((s, x) => s + x.f.ppg, 0);
    const xiIds = ctx.xiIds;
    const needMinutes = ctx.players.filter(p => !xiIds.has(playerId(p)) && !p.injured && typeof p.sharpness === 'number' && Math.round(p.sharpness) < 75)
      .sort((a, b) => (b.ca || 0) - (a.ca || 0)).slice(0, 8);
    return `
      <div class="info-grid" style="margin-bottom:10px">
        <div><h3>Fitness today: your XI</h3>
          <p class="hint">Study 5: a team at 75% sharpness lost 0.37 points a game, at 80% condition 0.80 - more than any tactical setting. ${useTodaysFitness() ? 'The XI below already counts it ("Use today\'s fitness" is on).' : 'Tick "Use today\'s fitness" to pick the XI with it counted.'}</p>
          ${miniTable(['Player', 'Condition', 'Sharpness', 'Costs / game', 'Advice'], xiRows.map(x => `<tr><td>${nameCell(x.p)}</td><td>${pct(x.p.condition)}</td><td>${pct(x.p.sharpness)}</td><td>${(-x.f.ppg).toFixed(2)} pts</td><td>${advice(x.p)}</td></tr>`), 'Your XI is fit and sharp')}
          ${xiRows.length ? `<p class="hint" style="margin-top:6px">Together: about ${(-xiTotal).toFixed(2)} points in this match.</p>` : ''}
        </div>
        <div><h3>Needs minutes</h3>
          <p class="hint">Outside the XI and below 75% sharpness. Sharpness comes from playing: a reserve or U21 game, a friendly or a late sub keeps them ready for when you need them.</p>
          ${miniTable(['Player', 'Age', 'Sharpness', 'Condition'], needMinutes.map(p => `<tr><td>${nameCell(p)}</td><td>${p.info.Age || '—'}</td><td>${pct(p.sharpness)}</td><td>${pct(p.condition)}</td></tr>`), 'Everyone is sharp')}
        </div>
      </div>`;
  }

  // --- Match Lab: the evidence, and your squad checked against it ---
  //
  // Fm-Match-Lab (github.com/caiograco289/Fm-Match-Lab) replays real FM27 matches on the game's own engine with one
  // thing changed at a time; these are its published results (Studies 1-8, 10-12 November 2026) plus the other FM27
  // tests it compares itself with. Numbers are points per game (ppg) unless marked; +0.1 ppg is about 4 points a season.

  const LAB = {
    levers: [
      ['Match sharpness', 'team at 50%: −1.03 ppg; 75%: −0.37 (against its usual 90-100%); full sharpness +0.10 (likely)', 'Rotate; give fringe players minutes so they are sharp when needed'],
      ['Condition', 'team at 80%: −0.80; 90%: −0.28; full condition +0.13 (confirmed)', 'Rest tired starters; it outweighs any tactical change'],
      ['Positions', 'starters capped at 15: −0.26; capped at 10: −0.85. Natural in extra outfield positions: no effect', 'Play people where they are Natural or Accomplished'],
      ['Tactical familiarity', 'untrained (under 20): about −0.33; learned (50+): +0.2 to 0.3; untrained to learned ≈ +0.5', 'Train the tactic as a whole and keep at it; no gain beyond the plateau'],
      ['In-match management', 'the AI running the team instead of the assistant: −0.56 (provisional)', 'Keep the assistant (or yourself) in charge'],
      ['Pressing trap', 'show inside: −0.19; show outside: −0.23 (confirmed on 1,200 pairs)', 'Leave it on standard'],
      ['Team cohesion', 'lowest to highest: +0.21 (+0.32 xG difference, confirmed)', 'Avoid big squad turnover mid-season'],
      ['Mentality', 'one step more attacking: −0.12 (−0.22 xGD, confirmed); more defensive: no clear change', 'Don\'t push up a level hoping for goals'],
      ['Tactic', 'community tactics beat every installed preset by 0.1-0.8; Park the Bus and Catenaccio worst', 'Use a proven tactic over a preset'],
      ['Tactical Tweaks', 'Lock It Down from kick-off: about −0.2; no tweak helps on average', 'Save tweaks for late-game situations'],
      ['No measurable effect in a match', 'current ability, reputation, height, weight, morale (small), buy-in, every personality field, club cohesion, most single team instructions', 'Don\'t pay for CA or reputation the engine doesn\'t use'],
    ],
    familiarity: [[0, -0.33, -0.47], [10, -0.32, -0.44], [20, -0.20, -0.13], [30, -0.04, 0.08], [40, 0.07, 0.13], [50, 0.19, 0.28],
      [60, 0.09, 0.33], [70, 0.17, 0.27], [80, 0.32, 0.41], [90, 0.18, 0.34], [100, 0.18, 0.34]],
    league: [
      ['STORMBRINGER 27 BBMIW 424 P102', 1.71, 1.66, 'community'], ['ZaZ - Ace of Clubs 1.0', 1.70, 1.65, 'community'],
      ['ZaZ - Ace of Diamonds 1.0', 1.67, 1.67, 'community'], ['ZaZ - Ace of Hearts 1.0', 1.57, 1.60, 'community'],
      ['ARGUS 27v3 3421 P103', 1.53, 1.62, 'community'], ['ZaZ - Ace of Spades 1.0', 1.52, 1.61, 'community'],
      ['HIGHWAY STAR 27 4231 P101', 1.48, 1.51, 'community'], ['TIME 27 4321 P100', 1.46, 1.54, 'community'],
      ['Gegenpress', 1.37, 1.45, 'preset'], ['Fluid Counter-Attack', 1.37, 1.34, 'preset'], ['Wing Play', 1.33, 1.27, 'preset'],
      ['Route One', 1.27, 1.16, 'preset'], ['Vertical Tiki-Taka', 1.25, 1.32, 'preset'], ['Control Possession', 1.24, 1.36, 'preset'],
      ['Direct Counter-Attack', 1.21, 1.16, 'preset'], ['Tiki-Taka', 1.20, 1.22, 'preset'], ['Catenaccio', 0.97, 0.99, 'preset'],
      ['Park the Bus', 0.90, 0.86, 'preset'],
    ],
    tweaks: [
      ['Lock It Down', '−0.20 (t −5.9)', '−0.30 ppg, −0.73 xGD', 'fewer goals at both ends; meant for protecting a late lead'],
      ['Play Out The Back', '+0.07', '—', 'nothing clear'],
      ['Go Narrower', '+0.05', 'within noise', 'nothing clear'],
      ['Throw The Kitchen Sink', '+0.04', '−0.34 xGD', 'hurts a tactic already at high tempo / pressing; neutral on average'],
      ['Go Long', '+0.01', '−0.18 xGD', 'as above'],
      ['Play With More Urgency', '+0.01', '−0.16 xGD', 'as above'],
      ['Goalkeeper Up For Set Pieces', '−0.01', '−0.17 ppg', 'concedes +0.2-0.3 goals a game: the keeper is caught upfield'],
      ['Play With More Patience', '−0.02', '−0.04 xGD', 'the early "gain" didn\'t hold up'],
      ['The other eleven', 'within ±0.03', 'within ±0.11 xGD', 'nothing clear'],
    ],
  };

  function renderMatchLab() {
    const box = el.matchLabBody;
    if (!box) return;
    const ppg = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}`;
    const ctx = squadContext();

    // 1. your squad against the evidence (live where the data allows)
    let checks = '';
    if (ctx) {
      const items = [];
      if (squadHasFitness()) {
        const tired = ctx.xi.map(p => ({ p, f: fitnessCost(p) })).filter(x => x.f.ppg < -0.005);
        const total = tired.reduce((s, x) => s + x.f.ppg, 0);
        items.push(['Fitness today', tired.length ? `${tired.length} of your XI below full condition or sharpness: about ${(-total).toFixed(2)} points in this match` : 'your XI is fit and sharp', tired.length ? 'Team Info lists who to rest; "Use today\'s fitness" picks around them' : '']);
      } else {
        items.push(['Fitness today', 'not available (needs the live game)', '']);
      }
      if (ctx.ev) {
        const off = ctx.ev.assignment.filter(r => r && r.familiarity && r.familiarity.cost20 !== undefined && r.familiarity.rating < 20);
        const cost = off.reduce((s, r) => s + r.familiarity.cost20 * STARTER_PPG_PER_POINT, 0);
        items.push(['Positions', off.length ? `${off.length} starter${off.length === 1 ? '' : 's'} below Natural in their slot: about ${(cost * SEASON_GAMES).toFixed(1)} points over a season` : 'everyone in your XI plays a natural position', off.length ? 'Team Info names them' : '']);
      } else {
        items.push(['Positions', 'set up your tactic on the pitch to check the XI', '']);
      }
      const gkr = ctx.ev ? ctx.ev.assignment.find((r, i) => r && ctx.slots[i].positionCode === 'GK') : null;
      const kick = gkr ? vecOf(gkr.player)[ATTR_INDEX[attrKey('Kicking')]] : NaN;
      if (kick === kick) items.push(['Keeper Kicking', `${esc(gkr.player.info.Player)}: ${kick.toFixed(0)}`, Math.round(kick) >= 15 ? 'High Kicking was the one clearly negative attribute (real squads): try short distribution if you build from the back' : 'nothing to do']);
      checks = miniTable(['Check', 'Your squad', 'What to do'], items.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`));

      const model = impactCaModel(ctx.players);
      if (model) {
        const rows = ctx.players.map(p => ({ p, d: impactVsCa(p, model) })).filter(x => x.d !== null);
        const top = rows.slice().sort((a, b) => b.d - a.d).slice(0, 5);
        const low = rows.slice().sort((a, b) => a.d - b.d).slice(0, 5);
        const tr = (x) => `<tr><td>${nameCell(x.p)}</td><td>${x.p.ca || '—'}</td><td>${impactHtml(x.p)}</td><td>${vsCaHtml(x.p, model)}</td></tr>`;
        checks += `
          <div class="info-grid" style="margin-top:10px">
            <div><h3>Worth more than their CA</h3><p class="hint">The engine plays on attributes, not CA. These players' match-engine fit is well above what their CA usually brings in your squad - don't sell or bench them on CA alone.</p>
              ${miniTable(['Player', 'CA', 'Impact', 'vs CA'], top.map(tr))}</div>
            <div><h3>Flattered by their CA</h3><p class="hint">CA (and so value and wages) higher than what they bring in a match: the first ones to question, or to sell while the price is right.</p>
              ${miniTable(['Player', 'CA', 'Impact', 'vs CA'], low.map(tr))}</div>
          </div>`;
      }
    }

    // 2. attributes
    const attrRows = Object.keys(ENGINE_WEIGHTS).map(n => `<tr><td>${n}${ENGINE_CAPS[n] ? ` <span class="muted-inline">(counts up to ${ENGINE_CAPS[n]})</span>` : ''}</td>
      <td>${(ENGINE_WEIGHTS[n] * 100).toFixed(1)}</td><td>${ppg(ENGINE_PPG[n] * 5)}</td><td>${(ENGINE_PPG[n] * 5 * SEASON_GAMES).toFixed(1)}</td></tr>`);
    const famRows = LAB.familiarity.map(([lv, p, x]) => `<tr><td>${lv}</td><td>${ppg(p)}</td><td>${ppg(x)}</td></tr>`);
    const leagueRows = LAB.league.map(([name, p, x, kind], i) => `<tr${kind === 'preset' ? ' class="lab-preset"' : ''}><td>${i + 1}</td><td>${esc(name)}</td><td>${kind === 'preset' ? 'FM preset' : 'community'}</td><td><strong>${p.toFixed(2)}</strong></td><td>${x.toFixed(2)}</td></tr>`);
    const tweakRows = LAB.tweaks.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`);
    const leverRows = LAB.levers.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td></tr>`);

    box.innerHTML = `
      <div class="panel">
        <div class="panel-head"><h2>Match Lab</h2><span class="hint" style="margin:0"><a href="https://github.com/caiograco289/Fm-Match-Lab" target="_blank" rel="noopener">Fm-Match-Lab</a>: real FM27 matches replayed on the game's own engine (27.0.1), one change at a time - over 250,000 matches</span></div>
        <p class="hint">Points per game (ppg) unless marked; +0.1 ppg is about 4 points over a season. Most results come from one club's real matches (a promoted Premier League side, mostly against stronger teams) - a dominant side may see different sizes. The tactic league and tweak tests used neutral, equal squads.</p>
        ${ctx ? `<h3>Your squad against the evidence</h3>${checks}` : '<p class="hint">Scan the game (or import a squad) to check your own squad against the evidence.</p>'}
      </div>
      <div class="panel">
        <div class="panel-head"><h2>The levers, measured</h2></div>
        ${miniTable(['What', 'Effect in a match', 'In practice'], leverRows)}
      </div>
      <div class="info-grid">
        <div class="panel">
          <div class="panel-head"><h2>Attributes the engine rewards</h2></div>
          <p class="hint">Studies 1-2: each attribute moved by ±5 for a whole squad. These are the weights behind Impact and the match-engine half of every rating. Everything else - Passing, Technique, First Touch, Crossing, Off The Ball, Tackling, Marking, Positioning, Decisions, Teamwork, Flair - showed no clear effect; goalkeeper Kicking was negative (real squads only).</p>
          ${miniTable(['Attribute', 'xGD / point ×100', 'ppg for +5 (squad)', 'Season pts for +5 (squad)'], attrRows)}
          <p class="hint" style="margin-top:6px"><strong>Over a season</strong> (harvestgreen22's in-game season tests): the same top four - Pace, Acceleration, Stamina, Jumping Reach. Natural Fitness (15%) and Pressure (21% of win rate from 1 to 18) mattered there but not inside a match: they act between matches (recovery, form). Natural Fitness counts in the app's Availability; Pressure's season effect isn't confirmed yet. Work Rate and Agility did nothing above 12.</p>
        </div>
        <div class="panel">
          <div class="panel-head"><h2>Tactical familiarity</h2></div>
          <p class="hint">Study 3: every player's eight tactical areas held at one level (the squad's own were about 40-60). An S-curve with a ceiling: 90 and 100 play identically.</p>
          ${miniTable(['Area level', 'ppg', 'xG difference'], famRows)}
          <ul class="lab-list">
            <li>Training counts twice as much as match exposure; each match adds about 2 to exposure.</li>
            <li>Training fades between sessions (about half after three weeks): keep training the tactic.</li>
            <li>Raising one area on its own does almost nothing - the effect is spread over all eight (pressing intensity matters most when untrained, for a pressing team).</li>
            <li>Attributes and familiarity add up: good players are worth the same with a new tactic (Study 4).</li>
          </ul>
        </div>
      </div>
      <div class="info-grid">
        <div class="panel">
          <div class="panel-head"><h2>Tactic league</h2></div>
          <p class="hint">Study 7b: 18 tactics, the same synthetic Premier League mid-table squad on every side, familiarity 70 for all, 20 seasons home and away. xPts = expected points from both sides' xG (steadier). Gaps of 0.1 ppg are real; the top three are level.</p>
          ${miniTable(['#', 'Tactic', '', 'ppg', 'xPts'], leagueRows)}
          <ul class="lab-list">
            <li>Every community tactic beat every preset, in both leagues (Study 7 and 7b) and on the club's real matches (Study 6).</li>
            <li>No rock-paper-scissors: a tactic's overall strength predicted its results against every style. Switching tactic for each opponent buys little.</li>
            <li>Among presets, Gegenpress and Fluid Counter-Attack lead; another tester found Wing Play strongest in its 4-2-4 shape. The defensive presets concede no fewer goals and score far fewer.</li>
            <li>Some tactics lose much more than others when unfamiliar (Study 6): the strongest kept their place.</li>
          </ul>
        </div>
        <div class="panel">
          <div class="panel-head"><h2>In-match Tactical Tweaks</h2></div>
          <p class="hint">Study 8, each tweak applied from kick-off. "Neutral" = every preset as the base tactic against four opponents (xPts per game); "high-tempo tactic" = the club's own pressing 4-2-4 against the ten presets.</p>
          ${miniTable(['Tweak', 'Neutral (xPts)', 'High-tempo tactic', 'Reading'], tweakRows)}
          <p class="hint" style="margin-top:6px">A tweak moves instructions one step, so what it does depends on where your tactic starts: pushing a tactic already at an extreme costs. Only applied from kick-off so far - late-game use (protecting a lead, chasing a game) is untested.</p>
        </div>
      </div>`;
  }

  // --- Team Info: the squad at a glance ---

  function renderTeamInfo() {
    const box = el.teamInfoBody;
    if (!box) return;
    const ctx = squadContext();
    if (!ctx) {
      box.innerHTML = emptyNote('Scan the game (or import a squad) to see your team at a glance.');
      return;
    }
    const { players, xiIds, benchIds } = ctx;
    const idOf = playerId;
    const byCa = players.slice().sort((a, b) => (b.ca || 0) - (a.ca || 0));
    const starIds = new Set(byCa.slice(0, 8).map(idOf));
    const avg = (arr, f) => (arr.length ? arr.reduce((s, x) => s + f(x), 0) / arr.length : 0);
    const matchday = (p) => xiIds.has(idOf(p)) || benchIds.has(idOf(p));
    const ownPlayers = players.filter(p => !p.raw['On Loan From']);
    const injured = players.filter(p => p.injured);
    const expiring = players.filter(p => { const m = monthsUntil(p.expires); return m !== null && m <= 12; });
    const wages = players.reduce((s, p) => s + (p.wageNum || 0), 0);

    const stars = byCa.slice(0, 6);
    const prospects = players.filter(p => (p.info.Age || 99) <= 21).sort((a, b) => (b.pa || 0) - (a.pa || 0)).slice(0, 6);
    const loanOut = ownPlayers.filter(p => !matchday(p) && (p.info.Age || 99) <= 23).sort((a, b) => (b.pa || 0) - (a.pa || 0)).slice(0, 8);
    const renew = ownPlayers.filter(p => (matchday(p) || starIds.has(idOf(p))) && monthsUntil(p.expires) !== null && monthsUntil(p.expires) <= 12)
      .sort((a, b) => monthsUntil(a.expires) - monthsUntil(b.expires)).slice(0, 8);
    const surplus = ownPlayers.filter(p => !matchday(p) && (p.info.Age || 0) >= 24)
      .sort((a, b) => (b.valueNum || 0) - (a.valueNum || 0)).slice(0, 6);

    const card = (label, val, sub) => `<div class="depth-summary-card"><span class="label">${label}</span><span class="val">${val}</span><span class="sub">${sub || ''}</span></div>`;
    const money = (v) => (v >= 1e6 ? '£' + (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : (v >= 1e3 ? '£' + Math.round(v / 1e3) + 'K' : '£' + v));
    const exp = (p) => {
      const m = monthsUntil(p.expires);
      return `${esc(p.expires || '—')}${m !== null ? ` <span class="muted-inline">(${m < 1 ? 'under a month' : Math.round(m) + ' mo'})</span>` : ''}`;
    };

    box.innerHTML = `
      <div class="panel">
        <div class="panel-head"><h2>Team Info</h2></div>
        <div class="depth-summary-grid">
          ${card('Squad', players.length, 'players on the books')}
          ${card('Average age', avg(players, p => p.info.Age || 0).toFixed(1), 'whole squad')}
          ${card('Average ability', avg(byCa.slice(0, 18), p => p.ca || 0).toFixed(0), 'best 18 (CA)')}
          ${card('Injured', injured.length, injured.length ? 'see below' : 'everyone fit')}
          ${card('Contracts ending', expiring.length, 'within 12 months')}
          ${card('Wage bill', wages ? money(wages) + '/wk' : '—', 'whole squad')}
        </div>
      </div>
      ${engineInsightsHtml(ctx)}
      <div class="info-grid">
        <div class="panel"><div class="panel-head"><h2>The stars</h2></div>
          ${miniTable(['Player', 'Age', 'Position', 'CA', 'PA'], stars.map(p => `<tr><td>${nameCell(p)}</td><td>${p.info.Age || '—'}</td><td>${esc(p.info.Position)}</td><td>${p.ca || '—'}</td><td>${p.pa || '—'}</td></tr>`))}
        </div>
        <div class="panel"><div class="panel-head"><h2>Brightest prospects</h2></div>
          ${miniTable(['Player', 'Age', 'Position', 'CA', 'PA'], prospects.map(p => `<tr><td>${nameCell(p)}</td><td>${p.info.Age || '—'}</td><td>${esc(p.info.Position)}</td><td>${p.ca || '—'}</td><td><strong>${p.pa || '—'}</strong></td></tr>`), 'No one aged 21 or under')}
        </div>
        <div class="panel"><div class="panel-head"><h2>Loan out for minutes</h2></div>
          <p class="hint">Young players outside your XI and bench - they need games more than they need the bench.</p>
          ${miniTable(['Player', 'Age', 'Position', 'CA', 'PA'], loanOut.map(p => `<tr><td>${nameCell(p)}</td><td>${p.info.Age || '—'}</td><td>${esc(p.info.Position)}</td><td>${p.ca || '—'}</td><td>${p.pa || '—'}</td></tr>`), 'Nobody young is out of the matchday squad')}
        </div>
        <div class="panel"><div class="panel-head"><h2>Offer a new contract</h2></div>
          <p class="hint">Key players (XI, bench or top eight by ability) whose deals end within a year.</p>
          ${miniTable(['Player', 'Age', 'CA', 'Contract ends', 'Wage'], renew.map(p => `<tr><td>${nameCell(p)}</td><td>${p.info.Age || '—'}</td><td>${p.ca || '—'}</td><td>${exp(p)}</td><td>${p.wageNum ? money(p.wageNum) + '/wk' : '—'}</td></tr>`), 'No key contracts ending soon')}
        </div>
        <div class="panel"><div class="panel-head"><h2>Surplus - could be sold</h2></div>
          <p class="hint">Players 24+ outside your XI and bench, most valuable first.</p>
          ${miniTable(['Player', 'Age', 'Position', 'CA', 'Value'], surplus.map(p => `<tr><td>${nameCell(p)}</td><td>${p.info.Age || '—'}</td><td>${esc(p.info.Position)}</td><td>${p.ca || '—'}</td><td>${p.valueNum ? money(p.valueNum) : '—'}</td></tr>`), 'No surplus players')}
        </div>
        <div class="panel"><div class="panel-head"><h2>Injured now</h2></div>
          ${miniTable(['Player', 'Position', 'Injury'], injured.map(p => `<tr><td>${nameCell(p)}</td><td>${esc(p.info.Position)}</td><td>${esc(p.injury || 'Injured')}</td></tr>`), 'Nobody injured (first team)')}
        </div>
      </div>`;
  }

  // --- Youngsters: who is worth the effort ---

  function renderYoungsters() {
    const box = el.youngstersBody;
    if (!box) return;
    const ctx = squadContext();
    if (!ctx) {
      box.innerHTML = emptyNote('Scan the game (or import a squad) to see your youngsters.');
      return;
    }
    const { players, options } = ctx;
    const top3 = players.slice().sort((a, b) => (b.ca || 0) - (a.ca || 0)).slice(0, 3);
    const starCA = top3.length ? top3.reduce((s, p) => s + (p.ca || 0), 0) / top3.length : 0;
    const starterCA = median(ctx.xi.map(p => p.ca || 0));
    const youths = players.filter(p => (p.info.Age || 99) <= youngMaxAge).sort((a, b) => (b.pa || 0) - (a.pa || 0));

    const rows = youths.map(p => {
      const ov = computePlayerPositionOverview(p, options)[0];
      const tags = [];
      if ((p.info.Age || 99) <= 19 && (p.pa || 0) >= Math.max(starCA + 10, 150)) tags.push(['Wonderkid', 'wonder']);
      else if ((p.pa || 0) >= starCA + 5) tags.push(['Future star', 'star']);
      else if ((p.pa || 0) >= starterCA) tags.push(['Future starter', 'starter']);
      else if ((p.pa || 0) >= starterCA - 15) tags.push(['Squad player', 'prospect']);
      else tags.push(['Unlikely to reach your level', 'low']);
      if ((p.ca || 0) >= starterCA - 5) tags.push(['Ready now', 'ready']);
      const g = growthProfile(p);
      return `<tr>
        <td>${nameCell(p)}</td>
        <td>${p.info.Age || '—'}</td>
        <td>${esc(p.info.Position)}</td>
        <td>${p.ca || '—'}</td>
        <td><strong>${p.pa || '—'}</strong></td>
        <td>${ov && ov.score !== null ? `${ov.role.ip.name} <span class="muted-inline">/ ${ov.role.oop.name}</span>` : '—'}</td>
        <td>${ov && ov.score !== null ? `<span class="score-pill">${ov.score.toFixed(1)}</span>` : '—'}</td>
        <td>${ov && ov.potentialScore !== null ? `<span class="score-pill potential-score">${ov.potentialScore.toFixed(1)}</span>` : '—'}</td>
        <td title="Average of determination, ambition, professionalism, adaptability, consistency, important matches, versatility (0-20)">${(g.factor * 20).toFixed(0)}</td>
        <td>${tags.map(t => `<span class="tag tag-${t[1]}">${t[0]}</span>`).join(' ')}</td>
      </tr>`;
    }).join('');

    // The future XI: the same tactic filled by potential, from the youngsters only.
    const slots = Object.values(grid);
    let futureHtml = '';
    if (slots.length) {
      const ranked = slots.map(slot => ({
        slot, role: slotRole(slot),
        ranked: rankPlayersForPotential(slot, null, youths, options),
      }));
      const assignment = greedyBestXI(ranked);
      const frows = inPitchOrder(ranked.map((rs, i) => ({ rs, a: assignment[i] })), x => x.rs.slot.positionCode).map(({ rs, a }) => `<tr>
        <td><strong>${posLabelOf(rs.slot.positionCode)}</strong></td>
        <td>${rs.role.name}</td>
        <td>${a ? `<strong>${esc(a.player.info.Player)}</strong>` : '<span style="color:var(--muted)">no youngster for this slot</span>'}</td>
        <td>${a ? (a.player.info.Age || '—') : ''}</td>
        <td>${a ? `<span class="score-pill potential-score">${a.score.toFixed(1)}</span>` : ''}</td>
        <td>${a ? a.currentFit.toFixed(1) : ''}</td>
        <td>${a ? famTagHtml(a.familiarity) : ''}</td>
      </tr>`).join('');
      futureHtml = `<div class="panel">
        <div class="panel-head"><h2>Future XI from the youngsters</h2></div>
        <p class="hint">Your tactic filled by potential, using only the players shown above (aged ${youngMaxAge} or under): how good they could become in each slot, and where they are now.</p>
        ${miniTable(['Position', 'Roles', 'Player', 'Age', 'Potential', 'Now', 'Familiarity'], [frows])}
      </div>`;
    }

    box.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h2>Youngsters</h2>
          <label class="filter-toggle" style="margin:0">Aged up to
            <select id="youngMaxAgeSelect">
              ${[19, 21, 23].map(a => `<option value="${a}"${a === youngMaxAge ? ' selected' : ''}>${a}</option>`).join('')}
            </select>
          </label>
        </div>
        <p class="hint">Who is worth the effort, and how good they could become. <strong>Wonderkid</strong>: 19 or under with a potential well above your best players; <strong>Future star</strong>: potential above your top three; <strong>Future starter</strong>: potential at your XI's level. Your XI's median ability is ${starterCA.toFixed(0)}, your top three average ${starCA.toFixed(0)}.</p>
        <div class="table-wrap"><table class="results-table">
          <thead><tr><th>Player</th><th>Age</th><th>Position</th><th>CA</th><th>PA</th><th>Best roles</th><th>Now</th><th>Potential</th><th>Growth</th><th>Verdict</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="10" style="color:var(--muted)">No players this young</td></tr>'}</tbody>
        </table></div>
      </div>
      ${futureHtml}`;

    const sel = box.querySelector('#youngMaxAgeSelect');
    if (sel) sel.addEventListener('change', () => { youngMaxAge = parseInt(sel.value, 10); renderYoungsters(); });
  }

  // --- World: the best players and the next generation, from the whole game database ---

  const WORLD_POSITIONS = [['', 'Any position'], ['GK', 'GK'], ['DL', 'D (L)'], ['DC', 'D (C)'], ['DR', 'D (R)'], ['WBL', 'WB (L)'], ['WBR', 'WB (R)'],
    ['DM', 'DM'], ['ML', 'M (L)'], ['MC', 'M (C)'], ['MR', 'M (R)'], ['AML', 'AM (L)'], ['AMC', 'AM (C)'], ['AMR', 'AM (R)'], ['ST', 'ST']];

  function worldLoad() {
    const live = window.FM26Live;
    if (!live || worldState.loading) return;
    worldState.loading = true;
    worldState.status = 'Reading the database…';
    renderWorld();
    live.fetchTop({
      kind: worldState.kind, position: worldState.position, nation: worldState.nation,
      maxAge: worldState.kind === 'nextgen' ? (worldState.maxAge || 21) : worldState.maxAge, limit: 100,
    }).then(players => {
      worldState.rows = players;
      worldState.status = `${players.length} players`;
    }).catch(e => {
      worldState.status = 'Could not load: ' + e.message;
    }).finally(() => {
      worldState.loading = false;
      if (currentTab === 'world') renderWorld();
    });
  }

  function renderWorld() {
    const box = el.worldBody;
    if (!box) return;
    if (!window.FM26Live) {
      box.innerHTML = emptyNote('The world lists read the whole game database, so they only work in the live app (FM27Plus.exe with the game open).');
      return;
    }
    const options = rankOptions();
    const rows = (worldState.rows || []).map((p, i) => {
      const ov = computePlayerPositionOverview(p, options)[0];
      return `<tr>
        <td>#${i + 1}</td>
        <td><strong>${esc(p.info.Player)}</strong></td>
        <td>${p.info.Age || '—'}</td>
        <td>${esc(p.raw['Club'] || '—')}</td>
        <td>${esc(p.raw['Nation'] || '')}</td>
        <td>${esc(p.info.Position)}</td>
        <td>${p.ca || '—'}</td>
        <td><strong>${p.pa || '—'}</strong></td>
        <td>${ov && ov.score !== null ? `${ov.role.ip.name} <span class="muted-inline">/ ${ov.role.oop.name}</span> <span class="score-pill">${ov.score.toFixed(1)}</span>` : '—'}</td>
        <td>${impactHtml(p)}</td>
        <td>${esc(p.raw['Transfer Value'] || '—')}</td>
      </tr>`;
    }).join('');

    box.innerHTML = `
      <div class="panel">
        <div class="panel-head"><h2>World</h2></div>
        <div class="scouting-filters" style="margin:0 0 10px;padding:0;border:0;background:none">
          <div class="form-group-inline"><label for="worldKind">List</label>
            <select id="worldKind">
              <option value="best"${worldState.kind === 'best' ? ' selected' : ''}>World's best players (by ability)</option>
              <option value="nextgen"${worldState.kind === 'nextgen' ? ' selected' : ''}>Next gen (best young potentials)</option>
            </select></div>
          <div class="form-group-inline"><label for="worldPosition">Position</label>
            <select id="worldPosition">${WORLD_POSITIONS.map(([v, l]) => `<option value="${v}"${v === worldState.position ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="form-group-inline"><label for="worldMaxAge">Max age</label>
            <input type="number" id="worldMaxAge" min="14" max="45" value="${worldState.maxAge}" placeholder="${worldState.kind === 'nextgen' ? '21' : 'Any'}"></div>
          <div class="form-group-inline"><label for="worldNation">Nation</label>
            <input type="text" id="worldNation" value="${esc(worldState.nation)}" placeholder="Any"></div>
          <button type="button" class="btn btn-sm btn-primary" id="worldLoadBtn"${worldState.loading ? ' disabled' : ''}>Load</button>
          <span class="hint" style="margin:0">${esc(worldState.status)}</span>
        </div>
        <div class="table-wrap scroll-table-wrap"><table class="results-table">
          <thead><tr><th>#</th><th>Player</th><th>Age</th><th>Club</th><th>Nation</th><th>Position</th><th>CA</th><th>PA</th><th>Best roles</th><th title="Match-engine fit (0-100): attributes weighted by what they were worth in FM27 matches (Fm-Match-Lab)">Impact</th><th>Value</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="11" style="color:var(--muted)">Press Load.</td></tr>'}</tbody>
        </table></div>
      </div>`;

    const read = () => {
      worldState.kind = box.querySelector('#worldKind').value;
      worldState.position = box.querySelector('#worldPosition').value;
      worldState.maxAge = box.querySelector('#worldMaxAge').value.trim();
      worldState.nation = box.querySelector('#worldNation').value.trim();
    };
    box.querySelector('#worldLoadBtn').addEventListener('click', () => { read(); worldLoad(); });
    box.querySelector('#worldKind').addEventListener('change', () => { read(); worldLoad(); });
    box.querySelector('#worldPosition').addEventListener('change', () => { read(); worldLoad(); });
    box.querySelector('#worldNation').addEventListener('keydown', (e) => { if (e.key === 'Enter') { read(); worldLoad(); } });
  }

  // --- Import List: look up a list of players exported from the game and show their ratings ---
  // The export can have any columns; only the player's name, age and position are used. Each player is found in the
  // game database by name + age (+ position to tell namesakes apart), then rated like everyone else in the app.

  const importState = { text: '', status: '', loading: false, results: null, sort: 'order', open: new Set(), slot: 'tactic' };
  const RATING_POS_LABELS = ['GK', '', 'D (L)', 'D (C)', 'D (R)', 'DM', 'M (L)', 'M (C)', 'M (R)', 'AM (L)', 'AM (C)', 'AM (R)', 'ST', 'WB (L)', 'WB (R)'];

  /** Rows of cells from CSV text: quotes, doubled quotes, CRLF and a BOM are handled. */
  function parseCsvText(text) {
    const rows = [];
    let row = [], cell = '', quoted = false;
    const src = String(text || '').replace(/^﻿/, '');
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (quoted) {
        if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && src[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(x => x.trim() !== '')) rows.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell);
    if (row.some(x => x.trim() !== '')) rows.push(row);
    return rows;
  }

  /** The pitch positions a game position string lists: "D (RC), WB (R), DM, M (C) Unknown" -> DR DC WBR DM MC. */
  function exportPositionCodes(text) {
    const out = new Set();
    String(text || '').split(',').forEach(part => {
      const m = part.trim().match(/^((?:GK|DM|WB|AM|ST|D|M)(?:\/(?:GK|DM|WB|AM|ST|D|M))*)\s*(?:\(([RLC]+)\))?/i);
      if (!m) return;
      const sides = (m[2] || '').toUpperCase().split('');
      m[1].toUpperCase().split('/').forEach(group => {
        if (group === 'GK') out.add('GK');
        else if (group === 'DM') out.add('DM');
        else if (group === 'ST') out.add('ST');
        else if (group === 'WB') sides.filter(x => x !== 'C').forEach(x => out.add('WB' + x));
        else if (group === 'D') sides.forEach(x => out.add('D' + x));
        else if (group === 'M') sides.forEach(x => out.add('M' + x));
        else if (group === 'AM') sides.forEach(x => out.add('AM' + x));
      });
    });
    return [...out];
  }

  /** {players, problem}: the name / age / position of every row of an export (header found by its Player or Name column). */
  function parseExportList(text) {
    const rows = parseCsvText(text);
    const norm = t => String(t || '').trim().toLowerCase();
    const hi = rows.findIndex(r => r.some(c => ['player', 'name'].includes(norm(c))));
    if (hi < 0) return { players: [], problem: 'Could not find a "Player" (or "Name") column. The first line of the export should be the column headings.' };
    const head = rows[hi].map(norm);
    const col = names => head.findIndex(h => names.includes(h));
    const ni = col(['player', 'name']), ai = col(['age']), pi = col(['position', 'pos', 'positions']);
    const seen = new Set();
    const players = [];
    rows.slice(hi + 1).forEach(r => {
      const name = (r[ni] || '').trim();
      if (!name) return;
      const age = ai >= 0 ? parseInt(r[ai], 10) : NaN;
      const position = pi >= 0 ? (r[pi] || '').trim() : '';
      const key = `${name}|${age}|${position}`;
      if (seen.has(key)) return;                       // the same player listed twice
      seen.add(key);
      players.push({ name, age: Number.isFinite(age) ? age : null, position, pos: exportPositionCodes(position) });
    });
    const missing = [];
    if (ai < 0) missing.push('Age');
    if (pi < 0) missing.push('Position');
    return { players, problem: missing.length ? `No ${missing.join(' / ')} column found; matching will use the name${ai < 0 ? '' : ' and age'} only, so namesakes may be mixed up.` : '' };
  }

  function importLookup() {
    const live = window.FM26Live;
    if (!live || importState.loading) return;
    const parsed = parseExportList(importState.text);
    if (!parsed.players.length) {
      importState.status = parsed.problem || 'No players found in that text.';
      renderImportList();
      return;
    }
    importState.loading = true;
    importState.open = new Set();
    importState.status = `Looking up ${parsed.players.length} players…` + (parsed.problem ? ' ' + parsed.problem : '');
    renderImportList();
    live.fetchLookup(parsed.players.map(p => ({ name: p.name, age: p.age, pos: p.pos }))).then(results => {
      importState.results = results.map((r, i) => Object.assign({}, r, { src: parsed.players[i] }));
      const found = results.filter(r => r.player).length;
      importState.status = `${found} of ${results.length} players found in the game` + (parsed.problem ? '. ' + parsed.problem : '.');
    }).catch(e => {
      importState.status = 'Could not look them up: ' + e.message;
    }).finally(() => {
      importState.loading = false;
      if (currentTab === 'importList') renderImportList();
    });
  }

  /** The slots of the current tactic, in pitch order (goalkeeper first), each with its in/out of possession roles. */
  function importSlots() {
    return inPitchOrder(Object.values(grid), slot => slot.positionCode).map(slot => ({ slot, role: slotRole(slot) }));
  }

  /** Each player scored for the roles set in every slot of the tactic; `fit` is the slot being compared (the best one
   *  for him, or the one picked in the "Compare for" menu). */
  function importRows() {
    const options = rankOptions();
    const slots = importSlots();
    if (importState.slot !== 'tactic' && !slots.some(x => x.slot.positionCode === importState.slot)) importState.slot = 'tactic';
    const rows = (importState.results || []).map((r, i) => {
      const p = r.player;
      let scored = [], fit = null;
      if (p) {
        scored = slots.map(x => Object.assign({}, x, { res: calculateSlotScore(p, x.slot, options) }));
        if (importState.slot === 'tactic') {
          scored.forEach(x => { if (x.res.score !== null && (!fit || x.res.score > fit.res.score)) fit = x; });
        } else {
          fit = scored.find(x => x.slot.positionCode === importState.slot) || null;
        }
      }
      const impact = p ? engineFit20(p) : null;
      return { i, r, p, scored, fit, score: fit && fit.res.score !== null ? fit.res.score : null, impact: impact === null ? null : impact * 5 };
    });
    const by = { pa: x => x.p ? x.p.pa : -1, ca: x => x.p ? x.p.ca : -1, score: x => x.score === null ? -1 : x.score, impact: x => x.impact === null ? -1 : x.impact };
    if (by[importState.sort]) rows.sort((a, b) => by[importState.sort](b) - by[importState.sort](a));
    return rows;
  }

  /** Every slot of the tactic for one player: the roles set there, his fit, and how at home he is in that position. */
  function buildImportTacticPanel(scored) {
    const panel = document.createElement('div');
    panel.className = 'panel';
    const list = scored.slice().sort((a, b) => (b.res.score === null ? -1 : b.res.score) - (a.res.score === null ? -1 : a.res.score));
    const rows = list.map(x => x.res.score === null
      ? `<tr><td>${esc(posLabelOf(x.slot.positionCode))}</td><td colspan="4" style="color:var(--muted)">No attribute data for these roles</td></tr>`
      : `<tr><td>${esc(posLabelOf(x.slot.positionCode))}</td><td>${esc(x.role.ip.name)}</td><td>${esc(x.role.oop.name)}</td>
          <td><span class="score-pill">${x.res.score.toFixed(1)}</span></td><td>${famTagHtml(x.res.familiarity)}</td></tr>`).join('');
    panel.innerHTML = `
      <div class="panel-head"><h2>Fit for your tactic</h2></div>
      <p class="hint">His fit for the exact in- and out-of-possession roles set in each position of your tactic, best first. Playing out of his usual position lowers the score.</p>
      <div class="table-wrap"><table class="results-table">
        <thead><tr><th>Position</th><th>In possession</th><th>Out of possession</th><th>Fit</th><th>Familiarity</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5" style="color:var(--muted)">Pick some positions on the pitch on the left first.</td></tr>'}</tbody>
      </table></div>`;
    return panel;
  }

  function importCsv(rows) {
    const q = v => '"' + String(v === undefined || v === null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [['Player', 'Age', 'Club', 'Position', 'CA', 'PA', 'Tactic slot', 'Role', 'Fit', 'Impact', 'Match', 'Note'].map(q).join(',')];
    rows.forEach(({ r, p, fit, score, impact }) => {
      lines.push([r.src.name, r.src.age, p ? p.raw['Club'] : '', p ? p.info.Position : r.src.position, p ? p.ca : '', p ? p.pa : '',
        fit && score !== null ? posLabelOf(fit.slot.positionCode) : '', fit && score !== null ? `${fit.role.ip.name} / ${fit.role.oop.name}` : '',
        score === null ? '' : score.toFixed(1),
        impact === null ? '' : impact.toFixed(1), r.status, r.note].map(q).join(','));
    });
    return lines.join('\r\n');
  }

  function renderImportList() {
    const box = el.importBody;
    if (!box) return;
    if (!window.FM26Live) {
      box.innerHTML = emptyNote('Import List looks players up in the whole game database, so it only works in the live app (FM27Plus.exe with the game open).');
      return;
    }
    const rows = importRows();
    const posChips = p => (p.ratings || []).map((v, k) => ({ v, k })).filter(x => x.v >= 10 && RATING_POS_LABELS[x.k])
      .sort((a, b) => b.v - a.v).map(x => `<span>${RATING_POS_LABELS[x.k]} ${x.v}</span>`).join('');
    const body = rows.map(({ i, r, p, fit, score, impact }) => {
      const open = importState.open.has(i);
      const mark = r.status === 'none' ? `<span class="match-note bad" title="${esc(r.note)}">Not found</span>`
        : (r.status === 'exact' ? '' : `<span class="match-note" title="${esc(r.note)}">${r.status === 'ambiguous' ? 'Several match' : (r.status === 'age' ? 'Age differs' : (r.status === 'pos' ? 'Position differs' : 'Name differs'))}</span>`);
      if (!p) {
        return `<tr class="import-row missing"><td>${i + 1}</td><td><strong>${esc(r.src.name)}</strong></td><td>${r.src.age || '—'}</td><td colspan="8">${mark} ${esc(r.note)}</td></tr>`;
      }
      return `<tr class="import-row" data-i="${i}">
        <td>${i + 1}</td>
        <td><strong>${esc(p.info.Player)}</strong> ${mark}</td>
        <td>${p.info.Age || '—'}</td>
        <td>${esc(p.raw['Club'] || '—')}</td>
        <td>${esc(p.info.Position)}</td>
        <td>${p.ca || '—'}</td>
        <td><strong>${p.pa || '—'}</strong></td>
        <td class="pos-chips">${posChips(p)}</td>
        <td>${fit && score !== null ? `<strong>${esc(posLabelOf(fit.slot.positionCode))}</strong> ${esc(fit.role.ip.name)} <span class="muted-inline">/ ${esc(fit.role.oop.name)}</span> <span class="score-pill">${score.toFixed(1)}</span> ${famTagHtml(fit.res.familiarity)}` : '—'}</td>
        <td>${impactHtml(p)}</td>
        <td>${open ? '▾' : '▸'}</td>
      </tr>${open ? `<tr class="import-detail" data-detail="${i}"><td colspan="11"></td></tr>` : ''}`;
    }).join('');

    box.innerHTML = `
      <div class="panel">
        <div class="panel-head"><h2>Import List</h2></div>
        <p class="hint">Paste a player list exported from the game (CSV), or choose the file. Any columns are fine: only <strong>Player</strong>, <strong>Age</strong> and <strong>Position</strong> are used to find each player in the game, then every player is rated here. Each is scored for the roles set in your tactic (the pitch on the left). Click a row for his attributes and his fit in every position of it.</p>
        <div class="import-box">
          <textarea id="importText" placeholder="Inf,Player,Nation,Club,World Reputation,Position,Age,Effectiveness&#10;Ctr,Alie Sesay,SLE,Precision,1.0,D (C) No-Nonsense Centre-Back,33,6/11">${esc(importState.text)}</textarea>
          <div class="import-actions">
            <input type="file" id="importFile" accept=".csv,.txt,.rtf" style="max-width:240px">
            <button type="button" class="btn btn-sm btn-primary" id="importGo"${importState.loading ? ' disabled' : ''}>Look up</button>
            <label class="filter-toggle" style="margin:0" title="Score every player for the roles set in one position of your tactic, or for whichever position of it suits him best">Compare for
              <select id="importSlot"><option value="tactic"${importState.slot === 'tactic' ? ' selected' : ''}>Best position in my tactic</option>${importSlots().map(x =>
                `<option value="${esc(x.slot.positionCode)}"${importState.slot === x.slot.positionCode ? ' selected' : ''}>${esc(posLabelOf(x.slot.positionCode))} — ${esc(x.role.name)}</option>`).join('')}</select></label>
            <label class="filter-toggle" style="margin:0">Sort
              <select id="importSort">${[['order', 'Export order'], ['pa', 'Potential'], ['ca', 'Current ability'], ['score', 'Tactic fit'], ['impact', 'Impact']]
                .map(([v, l]) => `<option value="${v}"${v === importState.sort ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
            <button type="button" class="btn btn-sm" id="importDownload"${rows.length ? '' : ' disabled'}>Download results (CSV)</button>
            <span class="hint" style="margin:0">${esc(importState.status)}</span>
          </div>
        </div>
        <div class="table-wrap"><table class="results-table">
          <thead><tr><th>#</th><th>Player</th><th>Age</th><th>Club</th><th>Position</th><th>CA</th><th>PA</th><th title="Position familiarity 10-20, as the game lists it">Positions</th><th title="His fit for the roles set in your tactic">Fit for your tactic</th><th title="Match-engine fit (0-100): attributes weighted by what they were worth in FM27 matches (Fm-Match-Lab)">Impact</th><th></th></tr></thead>
          <tbody>${body || '<tr><td colspan="11" style="color:var(--muted)">Paste a list above and press Look up.</td></tr>'}</tbody>
        </table></div>
      </div>`;

    importState.open.forEach(i => {
      const cell = box.querySelector(`tr[data-detail="${i}"] td`);
      const row = rows.find(x => x.i === i);
      if (cell && row && row.p) {
        const wrap = document.createElement('div');
        wrap.appendChild(buildAttributesPanel(row.p));
        wrap.appendChild(buildEnginePanel(row.p));
        wrap.appendChild(buildImportTacticPanel(row.scored));
        cell.appendChild(wrap);
      }
    });

    const text = box.querySelector('#importText');
    text.addEventListener('input', () => { importState.text = text.value; });
    box.querySelector('#importFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => { importState.text = String(reader.result || ''); importLookup(); };
      reader.readAsText(f);
    });
    box.querySelector('#importGo').addEventListener('click', () => { importState.text = text.value; importLookup(); });
    box.querySelector('#importSlot').addEventListener('change', (e) => { importState.slot = e.target.value; renderImportList(); });
    box.querySelector('#importSort').addEventListener('change', (e) => { importState.sort = e.target.value; renderImportList(); });
    box.querySelector('#importDownload').addEventListener('click', () => {
      const blob = new Blob([importCsv(rows)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'player-ratings.csv';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    });
    box.querySelectorAll('tr.import-row[data-i]').forEach(tr => tr.addEventListener('click', () => {
      const i = parseInt(tr.dataset.i, 10);
      if (importState.open.has(i)) importState.open.delete(i); else importState.open.add(i);
      renderImportList();
    }));
  }

  function switchTab(tabName) {
    currentTab = tabName;

    const tabs = {
      squadDepth: { btn: el.tabBtnSquadDepth, panel: el.tabSquadDepth },
      tacticalFit: { btn: el.tabBtnTacticalFit, panel: el.tabTacticalFit },
      tactics: { btn: el.tabBtnTactics, panel: el.tabTactics },
      teamInfo: { btn: el.tabBtnTeamInfo, panel: el.tabTeamInfo },
      youngsters: { btn: el.tabBtnYoungsters, panel: el.tabYoungsters },
      potential: { btn: el.tabBtnPotential, panel: el.tabPotential },
      playerSearch: { btn: el.tabBtnPlayerSearch, panel: el.tabPlayerSearch },
      financial: { btn: el.tabBtnFinancial, panel: el.tabFinancial },
      scouting: { btn: el.tabBtnScouting, panel: el.tabScouting },
      world: { btn: el.tabBtnWorld, panel: el.tabWorld },
      matchLab: { btn: el.tabBtnMatchLab, panel: el.tabMatchLab },
      importList: { btn: el.tabBtnImport, panel: el.tabImport },
    };

    Object.keys(tabs).forEach(name => {
      const t = tabs[name];
      if (!t.btn || !t.panel) return;
      const isActive = name === tabName;
      t.btn.classList.toggle('active', isActive);
      t.btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      t.panel.hidden = !isActive;
    });

    updateInjuredToggle();
    updateFitnessToggle();
    if (tabName === 'scouting' && scoutStale) rankScoutingSoon();
    if (tabName === 'world' && window.FM26Live && worldState.rows === null && !worldState.loading) worldLoad();
    renderExtraTab();
  }

  // Ranking a big pool takes a few seconds: say so first, then do it (the timeout lets the message paint).
  function rankScoutingSoon() {
    if (el.scoutingPanels && scoutSquad) {
      el.scoutingPanels.innerHTML = `<div class="panel"><p class="hint" style="margin:0">Ranking ${scoutSquad.players.length.toLocaleString()} players against your tactic…</p></div>`;
    }
    setTimeout(computeAndRender, 40);
  }

  function computeAndRenderLater() {
    renderPitchGrid();
    rankScoutingSoon();
  }

  function setupEventListeners() {
    if (el.tabBtnSquadDepth) el.tabBtnSquadDepth.addEventListener('click', () => switchTab('squadDepth'));
    if (el.tabBtnTacticalFit) el.tabBtnTacticalFit.addEventListener('click', () => switchTab('tacticalFit'));
    if (el.tabBtnPotential) el.tabBtnPotential.addEventListener('click', () => switchTab('potential'));
    if (el.tabBtnPlayerSearch) el.tabBtnPlayerSearch.addEventListener('click', () => switchTab('playerSearch'));
    if (el.tabBtnFinancial) el.tabBtnFinancial.addEventListener('click', () => switchTab('financial'));
    if (el.tabBtnScouting) el.tabBtnScouting.addEventListener('click', () => switchTab('scouting'));
    if (el.tabBtnTactics) el.tabBtnTactics.addEventListener('click', () => switchTab('tactics'));
    if (el.tabBtnTeamInfo) el.tabBtnTeamInfo.addEventListener('click', () => switchTab('teamInfo'));
    if (el.tabBtnYoungsters) el.tabBtnYoungsters.addEventListener('click', () => switchTab('youngsters'));
    if (el.tabBtnWorld) el.tabBtnWorld.addEventListener('click', () => switchTab('world'));
    if (el.tabBtnMatchLab) el.tabBtnMatchLab.addEventListener('click', () => switchTab('matchLab'));
    if (el.tabBtnImport) el.tabBtnImport.addEventListener('click', () => switchTab('importList'));
    // links inside the tabs that open another tab ("see the Match Lab tab")
    document.addEventListener('click', (e) => {
      const a = e.target.closest ? e.target.closest('[data-goto]') : null;
      if (!a) return;
      e.preventDefault();
      switchTab(a.getAttribute('data-goto'));
    });
    if (el.autoRolesBtn) el.autoRolesBtn.addEventListener('click', autoPickRoles);
    if (el.hiddenSelect) {
      try { const saved = localStorage.getItem('fm27plus.hidden'); if (saved && HIDDEN_STRENGTH[saved] !== undefined) el.hiddenSelect.value = saved; } catch (e) { /* storage unavailable */ }
      el.hiddenSelect.addEventListener('change', () => {
        try { localStorage.setItem('fm27plus.hidden', el.hiddenSelect.value); } catch (e) { /* storage unavailable */ }
        computeAndRender();
      });
    }
    if (el.ratingModelSelect) {
      try { const saved = localStorage.getItem('fm27plus.model'); if (saved && RATING_MODELS[saved] !== undefined) el.ratingModelSelect.value = saved; } catch (e) { /* storage unavailable */ }
      el.ratingModelSelect.addEventListener('change', () => {
        try { localStorage.setItem('fm27plus.model', el.ratingModelSelect.value); } catch (e) { /* storage unavailable */ }
        computeAndRender();
      });
    }

    if (el.playerSearchInput) {
      el.playerSearchInput.addEventListener('input', () => renderPlayerSearchResults());
    }

    if (el.clearTacticBtn) {
      el.clearTacticBtn.addEventListener('click', () => {
        grid = {};
        activePosCode = null;
        if (el.editor) el.editor.hidden = true;
        computeAndRender();
      });
    }

    if (el.saveFormationBtn) el.saveFormationBtn.addEventListener('click', saveCurrentFormation);
    if (el.formationNameInput) {
      el.formationNameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') saveCurrentFormation();
      });
    }
    if (el.loadFormationBtn) el.loadFormationBtn.addEventListener('click', loadSelectedFormation);
    if (el.deleteFormationBtn) el.deleteFormationBtn.addEventListener('click', deleteSelectedFormation);

    if (el.editorRole) {
      el.editorRole.addEventListener('change', (e) => {
        if (activePosCode && grid[activePosCode]) {
          grid[activePosCode].ipRoleId = e.target.value;
          updateEditorHint(grid[activePosCode]);
          computeAndRender();
        }
      });
    }

    if (el.editorOopRole) {
      el.editorOopRole.addEventListener('change', (e) => {
        if (activePosCode && grid[activePosCode]) {
          grid[activePosCode].oopRoleId = e.target.value;
          updateEditorHint(grid[activePosCode]);
          computeAndRender();
        }
      });
    }

    if (el.removeSlotBtn) {
      el.removeSlotBtn.addEventListener('click', () => {
        if (activePosCode && grid[activePosCode]) {
          delete grid[activePosCode];
          activePosCode = null;
          if (el.editor) el.editor.hidden = true;
          computeAndRender();
        }
      });
    }

    if (el.relatedOnlyToggle) {
      el.relatedOnlyToggle.addEventListener('change', () => computeAndRender());
    }

    if (el.potentialToggle) {
      el.potentialToggle.addEventListener('change', () => computeAndRender());
    }

    const hiddenList = document.getElementById('hiddenList');
    if (hiddenList) {
      hiddenList.addEventListener('change', (e) => {
        const cb = e.target;
        if (!cb || !cb.dataset || cb.dataset.pid === undefined) return;
        if (cb.checked) hiddenIds.add(cb.dataset.pid); else hiddenIds.delete(cb.dataset.pid);
        saveHiddenIds();
        squad = { players: visibleSquad(fullSquad) };
        const countEl = document.getElementById('hiddenCount');
        const n = fullSquad.filter(p => hiddenIds.has(String(p.id))).length;
        if (countEl) countEl.textContent = n ? `(${n} hidden)` : '';
        computeAndRender();
      });
    }
    if (el.hideInjuredToggle) {
      el.hideInjuredToggle.addEventListener('change', () => computeAndRender());
    }

    if (el.fitnessToggle) {
      try { el.fitnessToggle.checked = localStorage.getItem('fm27plus.fitness') === '1'; } catch (e) { /* storage unavailable */ }
      el.fitnessToggle.addEventListener('change', () => {
        try { localStorage.setItem('fm27plus.fitness', el.fitnessToggle.checked ? '1' : '0'); } catch (e) { /* storage unavailable */ }
        computeAndRender();
      });
    }

    [el.scoutSearchInput, el.scoutMaxAgeInput, el.scoutMinScoreInput, el.scoutMinPotentialInput].forEach(input => {
      if (input) input.addEventListener('input', () => computeAndRender());
    });
    if (el.scoutClearFiltersBtn) {
      el.scoutClearFiltersBtn.addEventListener('click', () => {
        if (el.scoutSearchInput) el.scoutSearchInput.value = '';
        if (el.scoutMaxAgeInput) el.scoutMaxAgeInput.value = '';
        if (el.scoutMinScoreInput) el.scoutMinScoreInput.value = '';
        if (el.scoutMinPotentialInput) el.scoutMinPotentialInput.value = '';
        computeAndRender();
      });
    }

    if (el.csvInput) {
      el.csvInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) handleSquadFile(e.target.files[0]);
      });
    }

    if (el.fileDrop) {
      el.fileDrop.addEventListener('dragover', (e) => {
        e.preventDefault();
        el.fileDrop.classList.add('drag-over');
      });
      el.fileDrop.addEventListener('dragleave', () => el.fileDrop.classList.remove('drag-over'));
      el.fileDrop.addEventListener('drop', (e) => {
        e.preventDefault();
        el.fileDrop.classList.remove('drag-over');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          handleSquadFile(e.dataTransfer.files[0]);
        }
      });
    }

    if (el.scoutCsvInput) {
      el.scoutCsvInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) handleScoutFile(e.target.files[0]);
      });
    }

    if (el.scoutFileDrop) {
      el.scoutFileDrop.addEventListener('dragover', (e) => {
        e.preventDefault();
        el.scoutFileDrop.classList.add('drag-over');
      });
      el.scoutFileDrop.addEventListener('dragleave', () => el.scoutFileDrop.classList.remove('drag-over'));
      el.scoutFileDrop.addEventListener('drop', (e) => {
        e.preventDefault();
        el.scoutFileDrop.classList.remove('drag-over');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          handleScoutFile(e.dataTransfer.files[0]);
        }
      });
    }
  }

  function handleSquadFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof parseSquadCsv === 'function') {
        squad = parseSquadCsv(e.target.result);
        if (el.importStatus) {
          el.importStatus.textContent = `Loaded ${squad.players.length} players (${file.name})`;
        }
        computeAndRender();
      }
    };
    reader.readAsText(file);
  }

  function handleScoutFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof parseSquadCsv === 'function') {
        scoutSquad = parseSquadCsv(e.target.result);
        if (el.scoutImportStatus) {
          el.scoutImportStatus.textContent = `Loaded ${scoutSquad.players.length} scouted players (${file.name})`;
        }
        computeAndRender();
      }
    };
    reader.readAsText(file);
  }

  function setDefault433() {
    grid = {};
    ['GK', 'DR', 'DCR', 'DCL', 'DL', 'DMC', 'MCR', 'MCL', 'AMR', 'AML', 'STC'].forEach(code => {
      grid[code] = Object.assign({ positionCode: code }, defaultRoleIds(code));
    });
  }

  // --- Hidden players: leave a player out of every squad list (e.g. one who has left or retired) ---
  // Remembered per computer by player ID, so it survives a rescan. Only the live squad uses it.
  const HIDDEN_STORAGE_KEY = 'fm27plus.hiddenPlayers';
  let hiddenIds = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(HIDDEN_STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) hiddenIds = new Set(saved.map(String));
  } catch (e) { /* storage unavailable: nothing hidden */ }

  function visibleSquad(players) {
    return players.filter(p => !hiddenIds.has(String(p.id)));
  }

  function saveHiddenIds() {
    try { localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify([...hiddenIds])); } catch (e) { /* storage unavailable */ }
  }

  function renderHiddenPanel() {
    const box = document.getElementById('hiddenPlayersBox');
    const list = document.getElementById('hiddenList');
    if (!box || !list) return;
    box.hidden = fullSquad.length === 0;
    const count = fullSquad.filter(p => hiddenIds.has(String(p.id))).length;
    const countEl = document.getElementById('hiddenCount');
    if (countEl) countEl.textContent = count ? `(${count} hidden)` : '';
    const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    list.innerHTML = fullSquad.slice().sort((a, b) => String(a.info.Player).localeCompare(String(b.info.Player))).map(p =>
      `<label><input type="checkbox" data-pid="${esc(p.id)}"${hiddenIds.has(String(p.id)) ? ' checked' : ''}> ${esc(p.info.Player)}<span class="sub">${esc(p.info.Age != null ? p.info.Age : '')}</span></label>`
    ).join('');
  }

  // Entry points for memory-bridge.js (live data straight from FM's memory).
  window.FM26App = {
    setSquad(players, statusText, info) {
      if (info && info.game_date) gameDate = parseDmy(info.game_date);
      fullSquad = players;
      squad = { players: visibleSquad(players) };
      renderHiddenPanel();
      if (el.importStatus) el.importStatus.textContent = statusText || '';
      computeAndRender();
    },
    setScoutPool(players, statusText) {
      scoutSquad = players ? { players } : null;
      scoutVersion++;
      scoutCache = null;
      scoutShown = {};
      if (el.scoutImportStatus) el.scoutImportStatus.textContent = statusText || '';
      if (currentTab === 'scouting' && scoutSquad && Object.keys(grid).length) {
        computeAndRenderLater();         // a big pool is ranked right now: say so first
      } else {
        computeAndRender();
      }
    },
    setEmptyMessages(squadText, scoutText) {
      if (squadText && el.emptyState) el.emptyState.querySelector('p').textContent = squadText;
      if (scoutText && el.scoutingEmptyState) el.scoutingEmptyState.querySelector('p').textContent = scoutText;
    },
    switchTab,
    rerender: computeAndRender,
  };

  function init() {
    setupEventListeners();
    setDefault433();
    refreshSavedFormationsSelect();
    computeAndRender();
    document.dispatchEvent(new Event('fm26app-ready'));
  }

  document.addEventListener('DOMContentLoaded', init);

})();