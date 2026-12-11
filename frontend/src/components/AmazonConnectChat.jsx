import { useEffect } from 'react';

/** Script element id from the Amazon Connect communications widget snippet. */
const WIDGET_ID = 'e87bbfa1-d144-42cc-a03b-876187736488';
const BOOT_ID = 'amazon-connect-chat-boot';

/** Official snippet, unchanged, plus the authenticate callback Amazon requires when a security key is enabled. */
const SNIPPET = `
(function(w, d, x, id){
  s=d.createElement('script');
  s.src='https://myconnectworkbench.my.connect.aws/connectwidget/static/amazon-connect-chat-interface-client.js';
  s.async=1;
  s.id=id;
  d.getElementsByTagName('head')[0].appendChild(s);
  w[x] =  w[x] || function() { (w[x].ac = w[x].ac || []).push(arguments) };
})(window, document, 'amazon_connect', '${WIDGET_ID}');
amazon_connect('styles', { iconType: 'CHAT', openChat: { color: '#ffffff', backgroundColor: '#0080ff' }, closeChat: { color: '#ffffff', backgroundColor: '#590481'} });
amazon_connect('snippetId', 'QVFJREFIaDRobWZ4TDRrQys5SXJsU0RsT2NjaHpDOEQvN3ZqSEZkQWdhY1I3SUhoUXdIRlJaaWVIdXc1Rlpsbm13T1VCcUZMQUFBQWJqQnNCZ2txaGtpRzl3MEJCd2FnWHpCZEFnRUFNRmdHQ1NxR1NJYjNEUUVIQVRBZUJnbGdoa2dCWlFNRUFTNHdFUVFNTXhMSjZvbGduSm9FZitSaUFnRVFnQ3ZaTVNJUnFKZVo0cG5kYVFwNEdTMjc4T1pQZlZIellpUjZOT3BMV29qNDR0NE9ieHYrN2ZISXEzaW46OkoxY29LSGd2TXBRcWNQZDhWZ1pNYzNsbjM0c1loT0craGRWMjg5NUtQdGVjN3Z0NTJ6aUlJdDNBdFVLNFhpL0VUN1dmTTB1TTR1cFczL1c2akFIUUpZVDl2NW1taWNDU2NpV3ZJNGZuUVY2ZTBaeVJEcmlpYlRPT05KTUNXbytRbWVYOTlVRU0rbks2ay9iMUFpdzV1QzhITTBBVUQ2dz0=');
amazon_connect('supportedMessagingContentTypes', [ 'text/plain', 'text/markdown', 'application/vnd.amazonaws.connect.message.interactive', 'application/vnd.amazonaws.connect.message.interactive.response' ]);
amazon_connect('customStyles', { fullscreenMode: true });
amazon_connect('authenticate', function (callback) {
  window.fetch('/api/connect/chat-token').then(function (res) {
    return res.json();
  }).then(function (data) {
    callback(data.data);
  });
});
`;

export function removeAmazonConnectChat() {
  document.getElementById(BOOT_ID)?.remove();
  document.getElementById(WIDGET_ID)?.remove();
  document.querySelectorAll('iframe').forEach((frame) => {
    const src = frame.getAttribute('src') || '';
    if (src.includes('connect.aws') || src.includes('amazon-connect')) frame.remove();
  });
  document
    .querySelectorAll('[id*="amazon-connect"], [class*="amazon-connect"]')
    .forEach((el) => el.remove());
  try {
    delete window.amazon_connect;
  } catch {
    window.amazon_connect = undefined;
  }
}

function fitConnectChatFrame() {
  const frame = document.getElementById('amazon-connect-widget-frame');
  if (!frame) return;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const set = (prop, value) => frame.style.setProperty(prop, value, 'important');
  const mobile = width < 768;
  const vv = window.visualViewport;
  const browserInset = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;

  set('position', 'fixed');
  set('z-index', '2147483000');
  set('box-sizing', 'border-box');

  if (!frame.classList.contains('show')) {
    const launcher = mobile ? 76 : 70;
    const bottom = (mobile ? 28 : 20) + browserInset;
    const right = mobile ? 16 : 20;
    set('width', `${launcher}px`);
    set('height', `${launcher}px`);
    set('min-width', `${launcher}px`);
    set('min-height', `${launcher}px`);
    set('max-width', `${launcher}px`);
    set('max-height', `${launcher}px`);
    set('top', 'auto');
    set('left', 'auto');
    set('right', `${right}px`);
    set('bottom', `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`);
    set('transform', 'none');
    set('border-radius', '999px');
    return;
  }

  if (mobile) {
    set('width', '100vw');
    set('height', '100dvh');
    set('min-width', '0');
    set('min-height', '0');
    set('max-width', '100vw');
    set('max-height', '100dvh');
    set('top', '0');
    set('right', '0');
    set('bottom', '0');
    set('left', '0');
    set('border-radius', '0');
    return;
  }

  const panelWidth = Math.min(width < 1024 ? 380 : 420, width - 32);
  const panelHeight = Math.min(width < 1024 ? 640 : 700, height - 104);
  set('width', `${panelWidth}px`);
  set('height', `${panelHeight}px`);
  set('min-width', '0');
  set('min-height', '0');
  set('max-width', 'calc(100vw - 24px)');
  set('max-height', 'calc(100dvh - 24px)');
  set('top', 'auto');
  set('left', 'auto');
  set('right', '16px');
  set('bottom', 'calc(88px + env(safe-area-inset-bottom, 0px))');
  set('border-radius', '16px');
}

/** Bottom-right Amazon Connect chat. Mount only when the widget should be visible. */
export default function AmazonConnectChat() {
  useEffect(() => {
    if (!document.getElementById(BOOT_ID) && !document.getElementById(WIDGET_ID)) {
      const boot = document.createElement('script');
      boot.id = BOOT_ID;
      boot.type = 'text/javascript';
      boot.text = SNIPPET;
      document.body.appendChild(boot);
    }

    const onChange = () => fitConnectChatFrame();
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    window.visualViewport?.addEventListener('resize', onChange);
    window.visualViewport?.addEventListener('scroll', onChange);
    const observer = new MutationObserver(onChange);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    });
    onChange();

    return () => {
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
      window.visualViewport?.removeEventListener('resize', onChange);
      window.visualViewport?.removeEventListener('scroll', onChange);
      observer.disconnect();
      removeAmazonConnectChat();
    };
  }, []);

  return null;
}
