'use strict';

const byId = id => document.getElementById(id);
const input = byId('url');
const routes = byId('jk');
const hint = byId('hint');
const media = byId('media');
const stage = byId('stage');
const state = byId('state');
// 软件端只获取静态线路。网页专用的两个播放模式不会出现在远程配置中。
const clientLines = byId('czkk-lines');
const defaultRoute = clientLines.querySelector('option');
const directRoute = new Option('直接播放 · MP4 / WebM / M3U8', 'direct');
routes.prepend(new Option('自动选择', 'auto'), directRoute);
routes.value = defaultRoute.value;
const historyKey = 'vvip.history';
const routeKey = 'vvip.route';
const launchKey = 'vvip.launch';
let records = [];
let hls, library, timer, toastTimer;
let currentPage;

function notify(message) {
  clearTimeout(toastTimer);
  byId('toast').textContent = message;
  toastTimer = setTimeout(() => byId('toast').textContent = '', 4000);
}

function parseAddress(text) {
  try {
    const address = text.trim();
    if (!/^https?:\/\//i.test(address) || /\s/.test(address)) return null;
    const url = new URL(address);
    return url.username || url.password ? null : url;
  } catch {
    return null;
  }
}

// 旧客户端只识别 url / jx。浏览器直接使用原线路，客户端请求则转换参数。
// 跳转目标只能取自静态线路表，不允许传入任意目标站点。
function resolveClientLine() {
  const params = new URLSearchParams(location.search);
  const key = params.get('czkk');
  let target;
  for (const option of clientLines.querySelectorAll('option[data-target]')) {
    if (new URL(option.value).searchParams.get('czkk') === key) target = option.dataset.target;
    option.value = option.dataset.target;
  }
  if (!params.has('czkk')) return false;
  const url = parseAddress(params.get('url') || '');
  if (!target || !url || params.getAll('url').length !== 1 || params.getAll('czkk').length !== 1) {
    showHint('线路或视频地址无效，请重新选择。', true);
    return true;
  }
  location.replace(target + encodeURIComponent(url.href));
  return true;
}

function isHls(url) {
  return /\.m3u8$/i.test(url.pathname) || /[?&](format|type)=m3u8(&|$)/i.test(url.search);
}

function selectedRoute(url) {
  if (routes.value !== 'auto' && routes.value !== defaultRoute.value) return routes.selectedOptions[0];
  return isHls(url) || /\.(mp4|webm|m4v|ogv|mov)$/i.test(url.pathname)
    ? directRoute : defaultRoute;
}

function showHint(message, invalid = false) {
  hint.textContent = message;
  hint.classList.toggle('error', invalid);
  input.setAttribute('aria-invalid', String(invalid));
}

function refresh() {
  const url = parseAddress(input.value);
  byId('next').hidden = !currentPage || currentPage.url !== url?.href;
  byId('paste').hidden = !!input.value;
  byId('clear').hidden = !input.value;
  if (!url) return showHint('支持视频网页链接、MP4、WebM 和 M3U8');
  const route = selectedRoute(url);
  showHint(route.value === 'direct' ? '浏览器直接播放，不经过第三方线路'
    : '播放时将把完整地址发送至第三方线路「' + route.text + '」');
}

function fill(value) {
  input.value = value;
  refresh();
  input.focus();
}

function choose(value) {
  if (Array.from(routes.options).some(option => option.value === value)) routes.value = value;
}

function saveHistory() {
  try { sessionStorage.setItem(historyKey, JSON.stringify(records)); } catch { /* 内存模式 */ }
}

function remember(url) {
  records = [{url: url.href, route: routes.value}, ...records.filter(item => item.url !== url.href)].slice(0, 10);
  saveHistory();
}

function renderHistory() {
  const entries = byId('entries');
  entries.replaceChildren();
  byId('erase').hidden = !records.length;
  if (!records.length) entries.textContent = '暂无播放记录';
  for (const item of records) {
    const button = document.createElement('button');
    button.textContent = item.url;
    button.title = item.url;
    button.onclick = () => {
      byId('log').close();
      choose(item.route);
      fill(item.url);
    };
    entries.append(button);
  }
}

function stop() {
  currentPage = null;
  byId('next').hidden = true;
  clearTimeout(timer);
  hls?.destroy();
  hls = null;
  const video = media.querySelector('video');
  media.replaceChildren();
  if (video) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  stage.classList.remove('active');
  byId('poster').hidden = false;
  byId('stop').hidden = true;
  state.textContent = '等待播放';
}

function loadLibrary() {
  if (window.Hls) return Promise.resolve(window.Hls);
  if (!library) {
    library = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'js/hls.light.min.js';
      script.onload = () => resolve(window.Hls);
      script.onerror = () => {
        library = null;
        reject(new Error('HLS 加载失败'));
      };
      document.head.append(script);
    });
  }
  return library;
}

async function playDirect(url) {
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.autoplay = true;
  media.append(video);
  const current = () => media.firstChild === video;
  function fail(message) {
    if (!current()) return;
    stop();
    state.textContent = '播放失败';
    showHint(message, true);
    notify(message);
  }
  video.onplaying = () => {
    if (!current()) return;
    clearTimeout(timer);
    state.textContent = '正在播放';
  };
  video.onpause = () => {
    if (current()) state.textContent = '已暂停';
  };
  video.onended = () => {
    if (current()) state.textContent = '播放结束';
  };
  video.onwaiting = () => {
    if (current()) state.textContent = '正在缓冲…';
  };
  video.oncanplay = () => {
    if (!current()) return;
    clearTimeout(timer);
    if (video.paused) state.textContent = '已就绪，点击播放';
  };
  video.onerror = () => fail('无法读取视频，请检查地址、格式或访问权限。');
  if (isHls(url) && !video.canPlayType('application/vnd.apple.mpegurl')) {
    try {
      const Hls = await loadLibrary();
      if (!current()) return;
      if (!Hls.isSupported()) return fail('此浏览器不支持 M3U8 播放。');
      hls = new Hls();
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) fail('M3U8 加载失败，请检查链接和视频源的跨域权限。');
      });
      hls.loadSource(url.href);
      hls.attachMedia(video);
    } catch {
      fail('无法加载 M3U8 播放组件，请刷新后重试。');
    }
  } else {
    video.src = url.href;
  }
}

function playHere(url, route, target) {
  stop();
  stage.classList.add('active');
  byId('poster').hidden = true;
  byId('stop').hidden = false;
  state.textContent = '正在加载…';
  timer = setTimeout(() => {
    state.textContent = '加载较慢，可尝试新窗口播放';
  }, 15000);
  if (route.value === 'direct') {
    playDirect(url);
  } else {
    currentPage = {url: url.href, index: route.index};
    byId('next').hidden = false;
    const frame = document.createElement('iframe');
    frame.title = '第三方播放线路 ' + route.text;
    frame.allow = 'autoplay; fullscreen; picture-in-picture';
    frame.referrerPolicy = 'no-referrer';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation');
    frame.onload = () => {
      if (media.firstChild !== frame) return;
      clearTimeout(timer);
      state.textContent = '第三方 · ' + route.text;
    };
    frame.src = target;
    media.append(frame);
  }
  if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({block:'start'});
}

function openPlayer(url, route, target) {
  // 直链在独立页面内仍使用同一个播放器，避免浏览器把 M3U8 当文件下载。
  const tab = window.open('about:blank', '_blank');
  if (!tab) return false;
  tab.opener = null;
  if (route.value === 'direct') {
    try {
      tab.sessionStorage.setItem(launchKey, url.href);
      tab.location.replace(new URL('index.html', location.href).href);
    } catch {
      tab.location.replace(url.href);
    }
  } else {
    tab.location.replace(target);
  }
  return true;
}

function play(external = false) {
  const url = parseAddress(input.value);
  if (!url) {
    if (document.fullscreenElement === stage) document.exitFullscreen();
    showHint(input.value.trim() ? '请填写完整的 http:// 或 https:// 视频地址。' : '请先粘贴视频地址。', true);
    input.focus();
    return;
  }
  refresh();
  const route = selectedRoute(url);
  const target = route.value === 'direct' ? url.href : route.value + encodeURIComponent(url.href);
  if (external) {
    if (!openPlayer(url, route, target)) {
      notify('浏览器阻止了新窗口，请允许弹出窗口或在本页播放。');
      return;
    }
    stop();
    state.textContent = '已在新窗口打开';
  } else {
    playHere(url, route, target);
  }
  remember(url);
  try { localStorage.setItem(routeKey, routes.value); } catch { /* 隐私模式 */ }
}

input.oninput = refresh;
routes.onchange = refresh;
byId('settings').onsubmit = event => {
  event.preventDefault();
  play();
};
byId('open').onclick = () => play(true);
byId('start').onclick = () => play();
byId('stop').onclick = () => { stop(); refresh(); };
byId('next').onclick = () => {
  if (!currentPage || currentPage.url !== parseAddress(input.value)?.href) return;
  const next = currentPage.index + 1;
  routes.selectedIndex = next >= routes.length ? defaultRoute.index : next;
  play();
};
byId('clear').onclick = () => fill('');
byId('paste').onclick = async () => {
  try {
    const text = (await navigator.clipboard.readText()).trim();
    if (!text) throw new Error();
    fill(text);
  } catch {
    input.focus();
    notify('请长按输入框或使用 Ctrl / ⌘ + V 粘贴。');
  }
};
byId('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (stage.requestFullscreen) await stage.requestFullscreen();
    else media.querySelector('video').webkitEnterFullscreen();
  } catch {
    notify('当前浏览器无法全屏，请试用播放器内的全屏按钮。');
  }
};
byId('recent').onclick = () => {
  renderHistory();
  byId('log').showModal();
};
byId('close').onclick = () => byId('log').close();
byId('erase').onclick = () => {
  records = [];
  saveHistory();
  renderHistory();
};
byId('favorite').onclick = () => notify(matchMedia('(pointer: coarse)').matches
  ? '请在浏览器菜单中选择“添加书签”或“添加到主屏幕”。'
  : '按 ' + (/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl') + ' + D 收藏本站。');
byId('copy').onclick = async () => {
  const address = location.protocol === 'file:' ? 'https://vip.7758527.xyz/' : location.origin + location.pathname;
  try {
    await navigator.clipboard.writeText(address);
    notify('已复制本站地址');
  } catch {
    prompt('复制本站地址分享给朋友', address);
  }
};

function restorePlayer() {
  let launch;
  try {
    const savedRoute = localStorage.getItem(routeKey);
    if (savedRoute !== 'auto') choose(savedRoute);
    launch = parseAddress(sessionStorage.getItem(launchKey) || '');
    sessionStorage.removeItem(launchKey);
    const saved = JSON.parse(sessionStorage.getItem(historyKey));
    if (Array.isArray(saved)) records = saved.filter(item => typeof item?.url === 'string' && parseAddress(item.url)).slice(0, 10);
  } catch { /* 存储不可用时仍可播放 */ }
  refresh();
  if (launch) {
    choose('direct');
    input.value = launch.href;
    refresh();
    playHere(launch, selectedRoute(launch), launch.href);
  }
}

if (!resolveClientLine()) restorePlayer();
