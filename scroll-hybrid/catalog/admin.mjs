import {videoSource} from './video-source.mjs';
import { specimens } from './kaik-specimens/families.mjs';
import { gridAssets } from './grid.mjs?v=dec19';
import { types, withoutDuplicates } from './model.mjs?v=tag-list-22';
import { LEGACY_UPLOAD_LIMIT, UPLOAD_PART_BYTES } from './upload-protocol.mjs';

const $ = selector => document.querySelector(selector);
const form = $('#work-form');
const caseForm = $('#case-form');
const editorPreview = $('#editor-preview');
const catalogUpdates = typeof BroadcastChannel === 'function' ? new BroadcastChannel('vanok-index') : null;
let data, active, busy = false, dirty = false;
let selectedCase, results = [];
let selection = new Set(), anchor;
let saveTimer, pendingSave, changingWork = false;
let creatingCase = false, presentedCase;
const workDragType = 'application/x-vanok-work';

addEventListener('hashchange', async () => {
  if (!data || !await flushWork()) return;
  creatingCase = false;
  editWork();
  renderList();
});

function message(text, state = '') {
  const output = active ? $('#editor-status') : $('#status');
  output.textContent = text;
  output.hidden = !text;
  output.dataset.state = state;
}

async function api(path, method = 'GET', body) {
  const options = {method};
  if (body instanceof FormData || body instanceof Blob) options.body = body;
  else if (body) {
    options.headers = {'Content-Type':'application/json'};
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/admin/' + path, options);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw Object.assign(new Error(payload.error || 'Request failed. Check sign-in and service configuration.'),
      {status:response.status});
  }
  return response.status === 204 ? null : response.json();
}
async function run(action, success = 'Saved.') {
  if (busy) return;
  busy = true;
  updateWorkNavigation();
  message('Working…');
  try {
    await action();
    message(success);
  } catch (error) {
    message(error.message, 'error');
  } finally {
    busy = false;
    updateWorkNavigation();
    if (active && dirty) scheduleSave();
  }
}

function optionList(select, entries) {
  const value = select.value;
  select.replaceChildren(...entries.map(([key,label]) => new Option(label, key)));
  if (entries.some(([key]) => key === value)) select.value = value;
}
const typeOptions = types.map(type => [type,type]);
for (const type of types) {
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.name = 'types';
  box.value = type;
  label.append(box, type);
  $('#type-tags').append(label);
}

const workList = $('#work-list');
const folderList = $('#case-folders');
const filePane = $('#file-pane');
const fileTagFilter = $('#file-tag-filter');
for (const type of types) fileTagFilter.add(new Option(type, type));
fileTagFilter.addEventListener('change', () => {
  if (!active) {
    selection = new Set();
    anchor = undefined;
  }
  filePane.scrollTop = 0;
  renderList();
});
function node(tag, className, value = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  return element;
}
function thumbnail(file) {
  const frame = node('span', 'thumbnail');
  frame.toggleAttribute('data-alpha',!!file?.alpha);
  const preview = file?.small || file?.webPreview || file?.preview || (file?.kind === 'image' ? file.src : '');
  if (preview) {
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.loading = 'lazy';
    img.decoding = 'async';
    const path = preview.replace(/^(?:https?:\/\/(?:www\.)?vanokregular\.com)?\/scroll-hybrid\//, '');
    const key = gridAssets[path];
    if (key && /\.(?:webp|jpe?g|png)$/i.test(path)) {
      img.addEventListener('error', () => { img.src = preview; }, {once:true});
      img.src = new URL('./grid/' + key + '-192.webp', import.meta.url).href;
    } else {
      img.src = preview;
    }
    frame.append(img);
  } else frame.textContent = file?.kind === 'font' ? 'Aa' : 'No preview';
  return frame;
}
function renderList() {
  const showTrash = location.hash === '#trash';
  const cases = [...data.cases, {id:'', title:'No case'}];
  const byCase = new Map(cases.map(project => [project.id, []]));
  for (const work of data.works) {
    if (Boolean(work.trashed) !== showTrash) continue;
    (byCase.get(work.caseId) ?? byCase.get('')).push(work);
  }
  const folders = cases.filter(project => !showTrash || byCase.get(project.id).length);
  if (!folders.some(project => project.id === selectedCase)) selectedCase = folders[0]?.id;
  const project = folders.find(item => item.id === selectedCase);
  fileTagFilter.hidden = showTrash || !project;
  const tag = fileTagFilter.hidden ? '' : fileTagFilter.value;
  const folderWorks = project ? byCase.get(project.id) : [];
  results = tag ? folderWorks.filter(work => work.types.includes(tag)) : folderWorks;

  $('#works-title').textContent = showTrash ? 'Trash' : 'Works';
  $('#back-to-works').hidden = !showTrash;
  $('#add-case').hidden = showTrash;
  $('#add-files').hidden = showTrash || !project;
  $('#file-pane-title').textContent = project?.title || 'Files';
  $('#empty-files').hidden = Boolean(results.length);
  $('#empty-files').textContent = showTrash ? 'Trash is empty.' : tag ? 'No files with this tag.' : 'Drop files here or choose Add files.';
  const folderScroll = folderList.scrollTop;
  const fileScroll = filePane.scrollTop;
  folderList.replaceChildren(...folders.map(item => caseFolder(item, byCase.get(item.id).length, showTrash)));
  const rows = workList.children;
  if (rows.length === results.length && results.every((work, i) => rows[i].work === work)) {
    for (const row of rows) {
      row.firstElementChild.setAttribute('aria-pressed', String(selection.has(row.work.id) || active === row.work.id));
    }
  } else {
    workList.replaceChildren(...results.map(workRow));
  }
  folderList.scrollTop = folderScroll;
  filePane.scrollTop = fileScroll;
  bindDrop(filePane, showTrash ? undefined : project?.id);
  showInspector(project?.id ? project : undefined);
}
function bindDrop(target, caseId) {
  target.ondragover = caseId === undefined ? null : event => {
    const moving = event.dataTransfer.types.includes(workDragType);
    if (!moving && !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = moving ? 'move' : 'copy';
    target.dataset.drag = '';
  };
  target.ondragleave = event => {
    if (!target.contains(event.relatedTarget)) delete target.dataset.drag;
  };
  target.ondrop = caseId === undefined ? null : event => {
    event.preventDefault();
    delete target.dataset.drag;
    const workId = event.dataTransfer.getData(workDragType);
    if (workId) moveWork(workId, caseId);
    else classifyFiles([...event.dataTransfer.files], caseId);
  };
}
async function selectCase(id) {
  if (changingWork || busy || savingCase) return;
  changingWork = true;
  updateWorkNavigation();
  try {
    if (!await flushWork()) return;
    const changed = selectedCase !== id;
    selectedCase = id;
    creatingCase = false;
    editWork();
    renderList();
    if (changed) filePane.scrollTop = 0;
    folderList.querySelector('[aria-current]').focus({preventScroll:true});
  } finally {
    changingWork = false;
    updateWorkNavigation();
  }
}
function caseFolder(project, count, showTrash) {
  const folder = node('button', 'case-folder', project.title);
  folder.type = 'button';
  folder.append(node('span', 'folder-count', String(count)));
  if (selectedCase === project.id) folder.setAttribute('aria-current', 'true');
  folder.onclick = () => selectCase(project.id);
  if (!showTrash) bindDrop(folder, project.id);
  return folder;
}
function workRow(work) {
  const row = node('li', 'work-row');
  row.work = work;
  const select = node('button', 'file-row');
  select.type = 'button';
  select.dataset.workId = work.id;
  select.setAttribute('aria-pressed', String(selection.has(work.id) || active === work.id));
  const file = work.media[work.previewIndex ?? 0];
  const name = work.specimen ? work.title : work.displayTitle || file?.name || '';
  if (!name) select.setAttribute('aria-label', work.types.join(', '));
  select.onclick = event => selectWork(work.id, event);
  if (!work.trashed && !work.specimen) {
    select.draggable = true;
    select.ondragstart = event => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData(workDragType, work.id);
    };
  }
  const info = node('span', 'file-info');
  if (name) info.append(node('span', 'file-name', name));
  const tags = node('span', 'file-types');
  for (const type of work.types) tags.append(node('span', 'card-type', type));
  if (work.media.length > 1) tags.append(node('span', 'card-type', `${work.media.length} ${work.specimen ? "styles" : "files"}`));
  info.append(tags);
  select.append(thumbnail(file), info);
  row.append(select);
  return row;
}
async function refresh() {
  const catalog = await api('catalog');
  data = {...catalog, works: withoutDuplicates(catalog.works).concat(specimens)};
  $('#add-case').disabled = false;
  renderList();
}
$('#add-files').onclick = () => chooseFiles(selectedCase);

async function upload(file) {
  let prepared = {file};
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  if (file.type === 'image/svg+xml' || extension === 'svg') {
    if (file.type !== 'image/svg+xml') prepared.file = new File([file], file.name, {type:'image/svg+xml'});
  } else if (file.type.startsWith('video/') || ['mp4','mov','webm'].includes(extension)) {
    try {
      const {prepareVideo, videoMimeTypes} = await import('./prepare-video.mjs?v=20');
      uploadStatus.textContent = 'Optimizing video without quality loss…';
      prepared = await prepareVideo(file, videoMimeTypes[extension] || file.type);
    } catch (error) {
      console.warn('Using the original video', error);
    }
  } else if (file.type === 'image/png' || extension === 'png') {
    try {
      const {optimizePng} = await import('./prepare-png.mjs');
      uploadStatus.textContent = 'Optimizing PNG without quality loss…';
      prepared.file = await optimizePng(file);
    } catch (error) {
      console.warn('Using the original image', error);
    }
  }
  try {
    if (prepared.file.size > LEGACY_UPLOAD_LIMIT) return await uploadInParts(prepared.file);
    const body = new FormData();
    body.append('file', prepared.file);
    uploadStatus.textContent = 'Uploading ' + prepared.file.name + '…';
    const uploaded = await api('upload','POST',body);
    return {...uploaded, name:prepared.file.name};
  } finally {
    await prepared.cleanup?.().catch(() => {});
  }
}
async function uploadInParts(file) {
  const {key, src, kind} = await api('upload/chunks', 'POST', {size:file.size, contentType:file.type});
  const path = 'upload/chunks/' + key;
  try {
    for (let offset = 0; offset < file.size; offset += UPLOAD_PART_BYTES) {
      const part = file.slice(offset, offset + UPLOAD_PART_BYTES);
      uploadStatus.textContent = `Uploading ${file.name} · ${Math.floor(offset / file.size * 100)}%`;
      for (let retries = 0;; retries++) {
        try {
          await api(path + '?offset=' + offset, 'PUT', part);
          break;
        } catch (error) {
          if (retries === 2 || (error.status && error.status < 500 && error.status !== 429)) throw error;
          await new Promise(resolve => setTimeout(resolve, 300 * 2 ** retries));
        }
      }
    }
    return {src, kind, name:file.name};
  } catch (error) {
    await api(path, 'DELETE').catch(() => {});
    throw error;
  }
}
function renderEditorPreview(file) {
  editorPreview.toggleAttribute('data-alpha',!!file?.alpha);
  editorPreview.querySelector('video')?.pause();
  if (file?.kind === 'video') {
    const video = document.createElement('video');
    video.muted = video.defaultMuted = video.loop = video.playsInline = video.autoplay = true;
    if (file.webPreview || file.preview) video.poster = file.webPreview || file.preview;
    video.src = videoSource(file);
    editorPreview.replaceChildren(video);
    return;
  }
  const src = file?.webPreview || file?.preview || (file?.kind === 'image' ? file.src : '');
  if (src) {
    const image = new Image();
    image.alt = '';
    image.fetchPriority = 'high';
    image.src = src;
    image.toggleAttribute('data-vector', /\.svg(?:[?#]|$)/i.test(src));
    editorPreview.replaceChildren(image);
  } else {
    editorPreview.textContent = 'No preview';
  }
}
function showWorkFiles(work) {
  const media = work?.media ?? [];
  const section = $('#editor-files');
  const list = $('#editor-file-list');
  section.hidden = media.length < 2;
  list.replaceChildren();
  if (!media.length) {
    editorPreview.querySelector('video')?.pause();
    editorPreview.replaceChildren();
    return;
  }
  const initial = Math.min(work.previewIndex ?? 0, media.length - 1);
  if (work.specimen) {
    section.hidden = false;
    $('#editor-files-title').textContent = 'Styles (' + media.length + ')';
    const styles = document.createElement('select');
    styles.setAttribute('aria-label', 'Typeface style');
    for (const file of media) styles.add(new Option(file.name));
    styles.onchange = () => renderEditorPreview({...media[styles.selectedIndex], preview: undefined});
    list.append(styles);
    styles.onchange();
    return;
  }
  if (media.length === 1) {
    renderEditorPreview(media[initial]);
    return;
  }
  $('#editor-files-title').textContent = `Files (${media.length})`;
  const buttons = media.map((file, index) => {
    const button = node('button', '');
    button.type = 'button';
    button.setAttribute('aria-label', file.name || `File ${index + 1} of ${media.length}`);
    button.append(thumbnail(file));
    button.onclick = () => selectFile(index);
    button.onkeydown = event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          !['ArrowLeft','ArrowRight'].includes(event.key)) return;
      const next = index + (event.key === 'ArrowLeft' ? -1 : 1);
      if (!buttons[next]) return;
      event.preventDefault();
      selectFile(next);
      buttons[next].focus();
    };
    return button;
  });
  function selectFile(index) {
    for (const [position, button] of buttons.entries()) {
      button.setAttribute('aria-pressed', String(position === index));
    }
    renderEditorPreview(media[index]);
  }
  list.append(...buttons);
  selectFile(initial);
}
form.elements.displayTitle.addEventListener('input', markDirty);
function markDirty() {
  dirty = true;
  $('#retry-work').hidden = true;
  message('Saving changes…');
  scheduleSave();
}
$('#type-tags').onchange = event => {
  if (!$('#type-tags').querySelector(':checked')) event.target.checked = true;
};
$('#type-tags').addEventListener('change', markDirty);
function updateWorkNavigation() {
  const trashed = Boolean(data?.works.find(work => work.id === active)?.trashed);
  const locked = busy || changingWork;
  $('.editor-body').inert = locked || trashed;
  $('.editor-actions').inert = locked;
  $('#trash-work').hidden = !active || trashed;
  $('#restore-work').hidden = !trashed;
  $('#open-trash').hidden = !trashed || location.hash === '#trash';
}
function editWork(work) {
  active = work?.id;
  anchor = active;
  selection = new Set(active ? [active] : []);
  dirty = false;
  form.hidden = !work;
  form.elements.displayTitle.value = work?.displayTitle || '';
  $('.editor-body').hidden = $('.editor-actions').hidden = Boolean(work?.specimen);
  $('#editor-title').textContent = work?.trashed ? 'Work in Trash' : 'Properties';
  if (work?.specimen) $('#editor-title').textContent = work.title;
  for (const box of form.querySelectorAll('[name=types]')) box.checked = Boolean(work?.types.includes(box.value));
  showWorkFiles(work);
  $('#retry-work').hidden = true;
  message('');
  updateWorkNavigation();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  if (!busy && !changingWork) saveTimer = setTimeout(flushWork, 500);
}
function saveWork() {
  if (pendingSave) return pendingSave;
  const fields = new FormData(form);
  const existing = data.works.find(work => work.id === active);
  const selectedTypes = fields.getAll('types');
  if (!selectedTypes.length) {
    message('Choose at least one type.', 'error');
    return false;
  }
  const primary = selectedTypes.includes(existing.primary) ? existing.primary : selectedTypes[0];
  const work = {...existing, primary, types:selectedTypes, displayTitle:fields.get('displayTitle').trim(),
    status:existing.media.length ? 'published' : existing.status};
  dirty = false;
  $('#retry-work').hidden = true;
  if (!busy) message('Saving changes…');
  pendingSave = api('work', 'PUT', work).then(saved => {
    const index = data.works.findIndex(item => item.id === saved.id);
    data.works[index] = {...saved, media:work.media};
    selectedCase = saved.caseId ?? '';
    updateWorkNavigation();
    renderList();
    catalogUpdates?.postMessage('catalog-updated');
    if (!dirty && !busy) message('Saved');
    return true;
  }, error => {
    dirty = true;
    message(error.message, 'error');
    $('#retry-work').hidden = false;
    return false;
  }).finally(() => { pendingSave = null; });
  return pendingSave;
}
async function flushWork() {
  clearTimeout(saveTimer);
  if (busy) return false;
  if (!active) return true;
  while (pendingSave || dirty) {
    if (!await saveWork()) return false;
    if (busy) return false;
  }
  return true;
}
async function selectWork(id, event = {}) {
  if (busy || changingWork || savingCase) return;
  changingWork = true;
  updateWorkNavigation();
  try {
    if (!await flushWork()) return;
    creatingCase = false;
    const additive = event.metaKey || event.ctrlKey;
    const picked = new Set(results.filter(work => selection.has(work.id)).map(work => work.id));
    const start = results.findIndex(work => work.id === anchor);
    const end = results.findIndex(work => work.id === id);
    if (end < 0) return;
    let nextAnchor = id;
    if (event.shiftKey && start >= 0) {
      nextAnchor = anchor;
      if (!additive) picked.clear();
      for (const work of results.slice(Math.min(start, end), Math.max(start, end) + 1)) picked.add(work.id);
    } else if (additive && picked.has(id)) {
      picked.delete(id);
    } else {
      if (!additive) picked.clear();
      picked.add(id);
    }
    editWork(picked.size === 1 ? results.find(work => picked.has(work.id)) : undefined);
    selection = picked;
    anchor = nextAnchor;
    renderList();
    const row = workList.querySelector(`[data-work-id="${CSS.escape(id)}"]`);
    row?.focus({preventScroll:true});
    row?.scrollIntoView({block:'nearest'});
  } finally {
    changingWork = false;
    updateWorkNavigation();
  }
}
$('#retry-work').onclick = flushWork;
async function setWorkTrash(trashed) {
  if (!active || busy || changingWork) return;
  if (trashed && !confirm('Move this work to Trash? You can restore it later.')) return;
  if (!await flushWork()) return;
  const work = data.works.find(item => item.id === active);
  await run(async () => {
    await api('work/trash', 'PUT', {id:work.id, trashed});
    work.trashed = trashed;
    $('#editor-title').textContent = trashed ? 'Work in Trash' : 'Properties';
    renderList();
    catalogUpdates?.postMessage('catalog-updated');
  }, trashed ? 'Moved to Trash.' : 'Work restored.');
}
$('#trash-work').onclick = () => setWorkTrash(true);
$('#restore-work').onclick = () => setWorkTrash(false);
async function moveWork(id, caseId) {
  if (busy || changingWork || savingCase || selectedCase === caseId) return;
  const source = selectedCase;
  const moving = selection.has(id) ? selection : new Set([id]);
  const ids = results.filter(work => moving.has(work.id) && !work.trashed && !work.specimen).map(work => work.id);
  if (!ids.length || !await flushWork() || selectedCase !== source) return;
  await run(async () => {
    await api('work/move', 'PUT', {ids, source, caseId});
    for (const work of data.works) {
      if (ids.includes(work.id)) work.caseId = caseId || null;
    }
    if (selection.has(id) || active === id) editWork();
    renderList();
    catalogUpdates?.postMessage('catalog-updated');
  }, 'Moved to case.');
}
folderList.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const folders = [...folderList.querySelectorAll('button')];
  const index = folders.indexOf(event.target);
  if (index < 0) return;
  if (event.key === 'ArrowRight' && results.length) {
    event.preventDefault();
    selectWork(results[0].id);
  } else if (['ArrowUp','ArrowDown'].includes(event.key)) {
    event.preventDefault();
    folders[index + (event.key === 'ArrowUp' ? -1 : 1)]?.click();
  }
});
function navigateFiles(event, id) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const left = event.key === 'ArrowLeft';
  const backwards = left || event.key === 'ArrowUp';
  if (!backwards && !['ArrowRight','ArrowDown'].includes(event.key)) return;
  const index = results.findIndex(work => work.id === id);
  if (index < 0) return;
  event.preventDefault();
  const next = results[index + (backwards ? -1 : 1)];
  if (next) selectWork(next.id);
  else if (left && index === 0) {
    selectCase(selectedCase);
  }
}
workList.addEventListener('keydown', event => navigateFiles(event, event.target.dataset.workId));
$('#type-tags').addEventListener('keydown', event => {
  if (event.target.type === 'checkbox') navigateFiles(event, active);
});
$('#cases-title').onkeydown = event => {
  if (event.key === 'ArrowLeft' && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    folderList.querySelector('[aria-current]')?.focus();
  }
};
addEventListener('beforeunload', event => {
  if (active && (dirty || pendingSave || busy)) event.preventDefault();
});
const uploadInput = $('#upload');
const classifyDialog = $('#classify-files');
const classifyForm = $('#classify-form');
const uploadStatus = $('#upload-status');
const publishFiles = $('#publish-files');
const cancelUpload = $('#cancel-upload');
let pickerCase, pendingUploads = [], localPreview, uploading = false;

function chooseFiles(caseId) {
  pickerCase = caseId;
  uploadInput.click();
}
uploadInput.onchange = () => {
  classifyFiles([...uploadInput.files], pickerCase);
  uploadInput.value = '';
};
async function classifyFiles(incoming, caseId) {
  if (!incoming.length || classifyDialog.open || !await flushWork() || classifyDialog.open) return;
  pendingUploads = incoming.map(file => ({file, id:crypto.randomUUID()}));
  classifyForm.reset();
  optionList(classifyForm.elements.caseId, [['','No case'], ...data.cases.map(item => [item.id,item.title])]);
  classifyForm.elements.caseId.value = caseId ?? '';
  optionList(classifyForm.elements.type, [['','Select a type'], ...typeOptions]);
  classifyForm.elements.type.value = '';
  $('#file-summary').textContent = incoming.length === 1 ? incoming[0].name : `${incoming.length} files`;
  const preview = $('#classify-preview');
  const image = incoming.find(file => file.type.startsWith('image/') || /\.svg$/i.test(file.name));
  if (image) {
    localPreview = URL.createObjectURL(image);
    preview.append(thumbnail({kind:'image', src:localPreview}));
  }
  preview.hidden = !image;
  uploadStatus.hidden = true;
  publishFiles.disabled = true;
  classifyDialog.showModal();
}
classifyForm.elements.type.onchange = () => { publishFiles.disabled = !classifyForm.elements.type.value; };
cancelUpload.onclick = () => classifyDialog.close();
classifyDialog.oncancel = event => { if (uploading) event.preventDefault(); };
classifyDialog.onclose = () => {
  if (localPreview) URL.revokeObjectURL(localPreview);
  localPreview = undefined;
  $('#classify-preview').replaceChildren();
  pendingUploads = [];
};
classifyForm.onsubmit = async event => {
  event.preventDefault();
  if (uploading || !classifyForm.reportValidity()) return;
  const {caseId, type} = Object.fromEntries(new FormData(classifyForm));
  uploading = publishFiles.disabled = cancelUpload.disabled = true;
  classifyForm.elements.caseId.disabled = classifyForm.elements.type.disabled = true;
  uploadStatus.hidden = false;
  uploadStatus.dataset.state = '';
  try {
    const count = pendingUploads.length;
    while (pendingUploads.length) {
      const item = pendingUploads[0];
      uploadStatus.textContent = `Publishing ${count - pendingUploads.length + 1} of ${count}…`;
      if (!item.media) {
        const {src, kind, name} = await upload(item.file);
        item.media = {src, kind, name, preview:kind === 'image' ? src : ''};
        try {
          const {makePreviews} = await import('./upload-preview.mjs?v=20');
          const variants = await makePreviews(item.file, kind);
          if (variants) {
            item.media.width = variants.width;
            item.media.height = variants.height;
            for (const field of ['preview','small','display']) {
              if (variants[field]) item.media[field] = (await upload(variants[field])).src;
            }
          }
        } catch (error) {
          console.warn('Using original media without generated preview', error);
        }
        if (kind === 'video') {
          try {
            const {makeGridClip} = await import('./prepare-video.mjs?v=20');
            const clip = await makeGridClip(item.file);
            if (clip) item.media.clip = (await upload(clip)).src;
          } catch (error) {
            console.warn('Grid clip unavailable, keeping the poster and original', error);
          }
        }
      }
      const saved = await api('work', 'PUT', {
        id:item.id, caseId, primary:type, types:[type], status:'published',
        span:0, previewIndex:0, media:[item.media],
      });
      const savedWork = {...saved, media:[item.media]};
      const index = data.works.findIndex(work => work.id === saved.id);
      if (index < 0) data.works.push(savedWork);
      else data.works[index] = savedWork;
      pendingUploads.shift();
    }
    classifyDialog.close();
    message('Published to Index.');
  } catch (error) {
    uploadStatus.textContent = `${pendingUploads[0].file.name}: ${error.message}`;
    uploadStatus.dataset.state = 'error';
  } finally {
    uploading = publishFiles.disabled = cancelUpload.disabled = false;
    classifyForm.elements.caseId.disabled = classifyForm.elements.type.disabled = false;
    renderList();
    catalogUpdates?.postMessage('catalog-updated');
  }
};
form.onsubmit = event => {
  event.preventDefault();
  flushWork();
};
const caseStatus = $('#case-status');
const saveCase = caseForm.querySelector('button[type="submit"]');
const cancelCase = $('#cancel-case');
let savingCase = false;
function showInspector(project) {
  const multiple = selection.size > 1;
  $('#empty-inspector').textContent = multiple ? `${selection.size} files selected` : 'Select a case or file to edit its properties.';
  const showCase = !multiple && !active && (creatingCase || Boolean(project));
  caseForm.hidden = !showCase;
  $('#empty-inspector').hidden = Boolean(active || showCase);
  if (!showCase) return;
  const key = creatingCase ? null : project.id;
  if (presentedCase === key) return;
  presentedCase = key;
  for (const field of ['id','title','indexDescription','client','team','services','date']) {
    caseForm.elements[field].value = creatingCase ? '' : project[field] ?? '';
  }
  $('#cases-title').textContent = creatingCase ? 'Add case' : 'Case properties';
  caseStatus.hidden = true;
  cancelCase.hidden = !creatingCase;
}
$('#add-case').onclick = async () => {
  if (changingWork || savingCase || !await flushWork()) return;
  editWork();
  creatingCase = true;
  presentedCase = undefined;
  renderList();
  caseForm.elements.title.focus();
};
cancelCase.onclick = () => {
  creatingCase = false;
  presentedCase = undefined;
  renderList();
  $('#add-case').focus();
};
caseForm.onsubmit = async event => {
  event.preventDefault();
  if (savingCase) return;
  const fields = Object.fromEntries(new FormData(caseForm));
  fields.id ||= crypto.randomUUID();
  caseForm.elements.id.value = fields.id;
  savingCase = saveCase.disabled = cancelCase.disabled = true;
  caseStatus.hidden = true;
  caseForm.inert = true;
  try {
    await api('case','PUT',fields);
    creatingCase = false;
    presentedCase = undefined;
    selectedCase = fields.id;
    await refresh();
    catalogUpdates?.postMessage('catalog-updated');
    caseStatus.textContent = 'Saved';
    caseStatus.dataset.state = '';
    caseStatus.hidden = false;
  } catch (error) {
    caseStatus.textContent = error.message;
    caseStatus.dataset.state = 'error';
    caseStatus.hidden = false;
  } finally {
    caseForm.inert = savingCase = saveCase.disabled = cancelCase.disabled = false;
  }
};
run(refresh, '');
