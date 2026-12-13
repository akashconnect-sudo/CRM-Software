import { useEffect, useRef, useState } from 'react';
import { aiApi } from '../../api';
import { getApiErrorMessage } from '../../utils/apiError';
import { AI_ASSISTANT_NAME } from '../../constants/modularPricing';
import { useLayout } from '../../context/LayoutContext';
import { parseLeadsFromFile } from '../../utils/parseLeadsFile';

function setInert(el, on) {
  if (!el) return;
  if (on) el.setAttribute('inert', '');
  else el.removeAttribute('inert');
}

const WELCOME =
  'Welcome to Pex AI. Main aapke workspace ka private assistant hoon. Hindi, English, ya Hinglish mein poochho. File attach karke leads bhi assign karwa sakte ho.';

const SUGGESTIONS = [
  'Aaj ke pending follow ups?',
  'Kitne missed calls hue?',
  'Upcoming meetings kya hain?',
  'Pipeline summary batao',
];

/**
 * Fixed right dock — sync answers, history, file attach → assign, meeting help.
 */
export default function PexAiAgentSheet() {
  const { pexAiOpen, closePexAi } = useLayout();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([{ role: 'assistant', content: WELCOME }]);
  const [started, setStarted] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [pendingLeads, setPendingLeads] = useState(null);
  const [attachLabel, setAttachLabel] = useState('');
  const [attachBusy, setAttachBusy] = useState(false);
  const bottomRef = useRef(null);
  const fileRef = useRef(null);
  const dockRef = useRef(null);

  useEffect(() => {
    setInert(dockRef.current, !pexAiOpen);
    if (!pexAiOpen) {
      const active = document.activeElement;
      if (active && dockRef.current?.contains(active) && typeof active.blur === 'function') {
        active.blur();
      }
    }
  }, [pexAiOpen]);

  useEffect(() => {
    if (!pexAiOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (historyOpen) setHistoryOpen(false);
        else closePexAi();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pexAiOpen, closePexAi, historyOpen]);

  useEffect(() => {
    if (!pexAiOpen) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pexAiOpen, busy, historyOpen]);

  const loadHistory = async () => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setError('');
    try {
      const res = await aiApi.listConversations({ limit: 30 });
      setHistoryRows(res.data?.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load chat history'));
    } finally {
      setHistoryLoading(false);
    }
  };

  const toggleHistory = () => {
    if (historyOpen) {
      setHistoryOpen(false);
      return;
    }
    void loadHistory();
  };

  const openConversation = async (id) => {
    setBusy(true);
    setError('');
    try {
      const res = await aiApi.getConversation(id);
      const data = res.data?.data;
      const rows = (data?.messages || []).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      }));
      setMessages(rows.length ? rows : [{ role: 'assistant', content: WELCOME }]);
      setConversationId(data?.id || id);
      setStarted(rows.some((m) => m.role === 'user'));
      setPendingLeads(null);
      setAttachLabel('');
      setHistoryOpen(false);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not open that chat'));
    } finally {
      setBusy(false);
    }
  };

  const startNewChat = () => {
    setConversationId(null);
    setMessages([{ role: 'assistant', content: WELCOME }]);
    setStarted(false);
    setInput('');
    setError('');
    setPendingLeads(null);
    setAttachLabel('');
    setHistoryOpen(false);
  };

  const onPickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAttachBusy(true);
    setError('');
    try {
      const parsed = await parseLeadsFromFile(file);
      const rows = parsed?.valid || [];
      if (!rows.length) {
        throw new Error(
          parsed?.invalid?.length
            ? 'File me valid leads nahi mili. Name aur phone check karo.'
            : 'No leads found in that file'
        );
      }
      setAttachLabel(`${file.name} · ${rows.length} leads`);
      setPendingLeads(rows);
      setHistoryOpen(false);
      await send(`File attached: ${file.name}`, { attachment: { rows } });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not read that file'));
      setAttachLabel('');
      setPendingLeads(null);
    } finally {
      setAttachBusy(false);
    }
  };

  const send = async (preset, extra = {}) => {
    const question = String(preset ?? input).trim();
    if ((!question && !extra.attachment) || busy) return;
    setStarted(true);
    setHistoryOpen(false);
    if (!extra.attachment) setInput('');
    setError('');
    setBusy(true);
    const userLine = question || 'File attached';
    const nextHistory = [...messages, { role: 'user', content: userLine }];
    setMessages(nextHistory);
    try {
      const payload = {
        question: userLine,
        conversationId,
        history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        ...extra,
      };
      if (!extra.attachment && pendingLeads?.length) {
        payload.pendingLeads = pendingLeads;
      }
      const res = await aiApi.askAdvisor(payload);
      const data = res.data?.data;
      const reply = data?.reply || 'No reply generated.';
      if (data?.conversationId) setConversationId(data.conversationId);
      if (Object.prototype.hasOwnProperty.call(data || {}, 'pendingLeads')) {
        setPendingLeads(data.pendingLeads);
        if (!data.pendingLeads) setAttachLabel('');
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      setError(getApiErrorMessage(err, `${AI_ASSISTANT_NAME} unavailable`));
    } finally {
      setBusy(false);
    }
  };

  const showSuggestions = !started || messages.length <= 1;

  return (
    <aside
      ref={dockRef}
      className={`pex-ai-dock${pexAiOpen ? ' is-open' : ''}`}
      aria-hidden={pexAiOpen ? undefined : true}
      aria-label={AI_ASSISTANT_NAME}
    >
      <header className="pex-ai-dock__head">
        <div className="pex-ai-dock__brand">
          <span className="pex-ai-dock__avatar" aria-hidden="true">
            <svg viewBox="0 0 32 32" className="pex-ai-dock__face">
              <circle cx="16" cy="16" r="14" className="pex-ai-dock__skin" />
              <ellipse cx="11" cy="14" rx="3.2" ry="3.6" className="pex-ai-dock__eye-white" />
              <ellipse cx="21" cy="14" rx="3.2" ry="3.6" className="pex-ai-dock__eye-white" />
              <circle cx="11" cy="14" r="1.45" className="pex-ai-dock__pupil" />
              <circle cx="21" cy="14" r="1.45" className="pex-ai-dock__pupil" />
              <path
                d="M12.5 21.5c1.4 1.2 5.6 1.2 7 0"
                className="pex-ai-dock__smile"
                fill="none"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <div>
            <p className="pex-ai-dock__kicker">Agent</p>
            <h2 className="pex-ai-dock__title">{AI_ASSISTANT_NAME}</h2>
          </div>
        </div>
        <div className="pex-ai-dock__actions">
          <button
            type="button"
            className={`pex-ai-dock__hist-btn${historyOpen ? ' is-on' : ''}`}
            onClick={toggleHistory}
            title="Previous chats"
          >
            History
          </button>
          <button type="button" className="pex-ai-dock__close" onClick={closePexAi} aria-label="Close">
            ×
          </button>
        </div>
      </header>

      <div className="pex-ai-dock__chat">
        <div className={`pex-ai-dock__history-pane${historyOpen ? ' is-open' : ''}`}>
          <div className="pex-ai-dock__history-bar">
            <p className="pex-ai-dock__suggest-label">Previous chats</p>
            <div className="pex-ai-dock__history-tools">
              <button type="button" className="pex-ai-dock__new" onClick={startNewChat}>
                New chat
              </button>
              <button
                type="button"
                className="pex-ai-dock__hist-close"
                onClick={() => setHistoryOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
          {historyLoading ? (
            <p className="pex-ai-dock__empty">Loading…</p>
          ) : historyRows.length === 0 ? (
            <p className="pex-ai-dock__empty">No previous chats yet.</p>
          ) : (
            <ul className="pex-ai-dock__history-list">
              {historyRows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className="pex-ai-dock__history-item"
                    onClick={() => openConversation(row.id)}
                  >
                    <span className="pex-ai-dock__history-title">{row.title || 'Chat'}</span>
                    <span className="pex-ai-dock__history-meta">{row.messageCount || 0} msgs</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`pex-ai-dock__msgs${historyOpen ? ' is-dimmed' : ''}`}>
          {messages.map((m, i) => (
            <div
              key={`${m.role}-${i}`}
              className={`pex-ai-dock__bubble pex-ai-dock__bubble--${m.role}`}
            >
              {m.content}
            </div>
          ))}
          {busy ? (
            <div className="pex-ai-dock__bubble pex-ai-dock__bubble--assistant">Thinking…</div>
          ) : null}

          {showSuggestions && !historyOpen ? (
            <div className="pex-ai-dock__suggest">
              <p className="pex-ai-dock__suggest-label">Try asking</p>
              <div className="pex-ai-dock__chips">
                {SUGGESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="pex-ai-dock__chip"
                    disabled={busy}
                    onClick={() => send(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        {error ? <p className="pex-ai-dock__err">{error}</p> : null}

        {!historyOpen ? (
          <form
            className="pex-ai-dock__form"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls,.txt"
              className="sr-only"
              onChange={onPickFile}
            />
            <button
              type="button"
              className="pex-ai-dock__attach"
              title="Attach leads file"
              disabled={busy || attachBusy}
              onClick={() => fileRef.current?.click()}
            >
              📎
            </button>
            <div className="pex-ai-dock__compose">
              {attachLabel ? (
                <p className="pex-ai-dock__attach-label">
                  {attachLabel}
                  <button
                    type="button"
                    className="pex-ai-dock__attach-clear"
                    onClick={() => {
                      setAttachLabel('');
                      setPendingLeads(null);
                    }}
                  >
                    ×
                  </button>
                </p>
              ) : null}
              <input
                className="input pex-ai-dock__input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  pendingLeads?.length
                    ? 'Sales names batao (ya all)…'
                    : 'Type your question…'
                }
                disabled={busy}
              />
            </div>
            <button type="submit" className="btn-primary shrink-0" disabled={busy || !input.trim()}>
              Send
            </button>
          </form>
        ) : null}
      </div>
    </aside>
  );
}
