'use strict';

(() => {
  const link = document.getElementById('release-link');
  const picker = document.getElementById('release-choice');
  const packages = {
    x64: document.getElementById('setup-x64').href,
    arm64: document.getElementById('setup-arm64').href
  };

  async function detectWindows() {
    const { userAgentData: hints, userAgent: ua } = navigator;
    if (hints?.mobile || /Windows Phone|Android|iPhone|iPad|iPod/i.test(ua)) return null;
    if (hints?.platform ? hints.platform !== 'Windows' : !/Windows NT/i.test(ua)) return null;

    // Windows ARM64 上的浏览器也可能在普通 UA 中显示 Win64、x64。
    if (hints?.getHighEntropyValues) {
      try {
        const info = await hints.getHighEntropyValues(['architecture', 'bitness', 'wow64']);
        const arch = (info.architecture || '').toLowerCase();
        if (arch === 'arm64' || arch === 'aarch64' || (arch === 'arm' && info.bitness === '64')) return 'arm64';
        if (arch === 'x64' || arch === 'amd64' || (arch === 'x86' && (info.bitness === '64' || info.wow64))) return 'x64';
        if (info.bitness === '32' || (arch && !['x86', 'arm'].includes(arch))) return null;
      } catch { /* 隐私设置可能禁止查询架构。 */ }
      return 'choose';
    }
    if (/\b(ARM64|aarch64)\b/i.test(ua)) return 'arm64';
    if (/\b(x64|AMD64|x86_64|WOW64)\b/i.test(ua)) return 'x64';
    if (/\b(i[3-6]86|x86|ARMv7)\b/i.test(ua)) return null;
    return 'choose';
  }

  const platform = detectWindows();
  platform.then(arch => {
    if (packages[arch]) {
      link.href = packages[arch];
      link.title = '下载厂长看看 · Windows ' + (arch === 'arm64' ? 'ARM64' : 'x64');
    }
  });

  link.addEventListener('click', async event => {
    // 检测完成后使用原生链接，支持复制下载地址和键盘操作。
    if (link.getAttribute('href') !== '#release-choice') return;
    event.preventDefault();
    const arch = await platform;
    if (packages[arch]) location.assign(packages[arch]);
    else if (arch === 'choose') picker.showModal();
    else notify('当前版本敬请期待');
  });

  picker.addEventListener('click', event => {
    if (event.target.closest('a')) picker.close();
  });
})();
