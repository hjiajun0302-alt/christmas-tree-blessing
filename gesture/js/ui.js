/**
 * 界面：加载遮罩、上传按钮、首次引导、保存图片、快捷键、状态条。
 */
import { STATE } from './config.js';
import { handleImageUpload } from './photos.js';
import { saveImage } from './capture.js';
import { isDemoMode } from './demo.js';
import { setBloomEnabled, isBloomEnabled } from './scene.js';

const SEEN_KEY = 'grand-luxury-tree:onboarded';

let statusEl = null;
let debugEl = null;
let onboardingEl = null;

export function initUI() {
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');
    onboardingEl = document.getElementById('onboarding');

    document.getElementById('file-input').addEventListener('change', handleImageUpload);
    document.getElementById('folder-input').addEventListener('change', handleImageUpload);
    document.getElementById('save-btn').addEventListener('click', onSave);
    document.getElementById('help-btn').addEventListener('click', () => toggleOnboarding(true));
    document.getElementById('onboarding-close').addEventListener('click', () => toggleOnboarding(false));

    initGestureButton();
    initBloomButton();

    window.addEventListener('keydown', onKeyDown);

    if (!isDemoMode() && !hasSeenOnboarding()) toggleOnboarding(true);
}

/* ---------- 按需加载手势 ---------- */

function initGestureButton() {
    const btn = document.getElementById('gesture-btn');
    if (!btn) return;

    // 演示模式接管了形态切换，手势按键会打架，直接藏起来
    if (isDemoMode()) {
        btn.style.display = 'none';
        return;
    }

    btn.addEventListener('click', onEnableGestures);
}

async function onEnableGestures(e) {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = '加载手势模型…';
    setStatus('正在加载手势模型…');

    try {
        // 动态 import：不点按钮就不下载 MediaPipe 模块与模型，
        // 打开页面只跑 3D 场景，手机流量和首屏都不受影响。
        const { initGestures } = await import('./gestures.js');
        const ok = await initGestures();
        if (ok) {
            btn.textContent = '手势已开启';
            // 成功后按钮留着当状态显示，不再可点
            return;
        }
        // initGestures 内部已经把失败原因写进状态条了，
        // 这里只恢复按钮，允许用户换个网络 / 授权后重试。
        btn.textContent = '重试手势';
        btn.disabled = false;
    } catch (err) {
        console.warn('[tree] 手势模块加载失败，仅鼠标模式可用', err);
        setStatus('手势加载失败 · 鼠标仍可操作');
        btn.textContent = '重试手势';
        btn.disabled = false;
    }
}

/* ---------- 辉光开关 ---------- */

function initBloomButton() {
    const btn = document.getElementById('bloom-btn');
    if (!btn) return;

    const paint = () => { btn.textContent = isBloomEnabled() ? '辉光：开' : '辉光：关'; };
    paint();
    btn.addEventListener('click', () => {
        setBloomEnabled(!isBloomEnabled());
        paint();
    });
}

/* ---------- 首次引导 ---------- */

function hasSeenOnboarding() {
    // 隐私模式下 localStorage 会直接抛异常，读不到就当没看过，无伤大雅
    try {
        return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
        return false;
    }
}

function toggleOnboarding(show) {
    if (!onboardingEl) return;
    onboardingEl.hidden = !show;

    if (show) return;
    try {
        localStorage.setItem(SEEN_KEY, '1');
    } catch {
        // 存不下就算了，下次再弹一遍也不是什么大问题
    }
}

/* ---------- 保存图片 ---------- */

async function onSave(e) {
    const btn = e.currentTarget;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Saving…';

    try {
        const ok = await saveImage();
        btn.textContent = ok ? 'Saved' : 'Failed';
    } catch (err) {
        console.error('[tree] 保存图片失败', err);
        btn.textContent = 'Failed';
    }

    setTimeout(() => {
        btn.textContent = label;
        btn.disabled = false;
    }, 1600);
}

/* ---------- 快捷键 ---------- */

function onKeyDown(e) {
    // 在输入框里打字时不触发快捷键
    if (e.target instanceof HTMLInputElement) return;
    // 放过一切组合键：Cmd/Ctrl+S 是「保存网页」，不该把树炸开；
    // Cmd+H 是 macOS 的隐藏窗口，Ctrl+D 是加书签，都不该被我们截胡。
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // 演示模式接管了形态切换，按键掺和进来只会打架
    if (isDemoMode()) return;

    if (e.key === 'Escape') {
        toggleOnboarding(false);
        return;
    }

    switch (e.key.toLowerCase()) {
        case 'h':
            // 隐藏全部 UI，方便截图 / 录屏当壁纸
            document.body.classList.toggle('ui-hidden-all');
            break;
        case 'd':
            // 手势调试数值默认藏起来，需要调阈值时按 D 打开
            document.body.classList.toggle('debug-visible');
            break;
        case 't':
            STATE.mode = 'TREE';
            STATE.focusTarget = null;
            break;
        case 's':
            STATE.mode = 'SCATTER';
            STATE.focusTarget = null;
            break;
    }
}

/* ---------- 状态显示 ---------- */

/** 面向用户的一行提示。 */
export function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
}

/** 手势原始数值，只有按过 D 才可见。 */
export function setDebug(text) {
    if (debugEl) debugEl.textContent = text;
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 800);
}
