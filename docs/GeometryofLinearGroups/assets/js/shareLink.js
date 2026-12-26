// Keep clipboard writes in the click handler (Safari requires a user gesture).
export function shareMessage(text) {
    let status = document.getElementById('share-message');
    if (!status) {
        status = document.createElement('div');
        status.id = 'share-message';
        status.setAttribute('role', 'status');
        status.style.cssText = 'position:fixed;top:65px;right:24px;max-width:calc(100vw - 48px);padding:10px 15px;background:#22283a;color:white;border:1px solid #ffffff35;border-radius:10px;box-shadow:0 4px 24px #0003;font:500 14px system-ui;z-index:99999;pointer-events:none';
        document.body.append(status);
    }
    status.textContent = text;
    clearTimeout(status.timer);
    status.timer = setTimeout(() => status.remove(), 2600);
}

export async function copyShareLink(url) {
    try {
        await navigator.clipboard.writeText(url);
        shareMessage('Link copied');
    } catch {
        window.prompt('Copy the link to this configuration', url);
    }
}
