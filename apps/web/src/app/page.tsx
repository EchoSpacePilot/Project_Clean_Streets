'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import {
  statusLabels,
  type Cleanup,
  type CleanupDetail,
  type ReviewInput,
  type Viewer,
} from '@clean-streets/contracts';

const demo = process.env.NEXT_PUBLIC_APP_MODE === 'demo';
function Photo({
  url,
  actor,
  token,
  label,
}: {
  url: string | null;
  actor: string;
  token?: string;
  label: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let objectUrl: string | undefined;
    let active = true;
    setSrc(null);
    const headers: Record<string, string> = demo
      ? { 'X-Demo-Actor': actor }
      : { Authorization: `Bearer ${token ?? ''}` };
    void fetch(url, { headers })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.blob();
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setSrc(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, actor, token]);
  return (
    <figure>
      {src ? (
        <img src={src} alt={label} />
      ) : (
        <p>
          {url ? 'Foto wird geladen …' : 'Kein Foto in diesen Beispieldaten.'}
        </p>
      )}
      <figcaption>{label} · privat</figcaption>
    </figure>
  );
}
export default function ReviewPage() {
  const client = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    return !demo && url && key ? createClient(url, key) : null;
  }, []);
  const [session, setSession] = useState<Session | null>(null);
  const [actor, setActor] = useState('reviewer');
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [items, setItems] = useState<Cleanup[]>([]);
  const [selected, setSelected] = useState<CleanupDetail | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const request = useCallback(
    async <T,>(path: string, body?: unknown): Promise<T> => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (demo) headers['X-Demo-Actor'] = actor;
      else if (session)
        headers.Authorization = `Bearer ${session.access_token}`;
      const result = await fetch(`/api/v1/${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const payload = await result.json();
      if (!result.ok) throw new Error(payload.error);
      return payload.data;
    },
    [actor, session],
  );
  const load = useCallback(async () => {
    try {
      const [me, list] = await Promise.all([
        request<Viewer | null>('me'),
        request<Cleanup[]>('cleanups'),
      ]);
      setViewer(me);
      setItems(list);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verbindung fehlgeschlagen.');
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!client) return;
    void client.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = client.auth.onAuthStateChange((_event, next) =>
      setSession(next),
    );
    return () => data.subscription.unsubscribe();
  }, [client]);
  useEffect(() => {
    setSelected(null);
    setReason('');
    if (selectedId)
      void request<CleanupDetail>(`cleanups/${selectedId}`)
        .then(setSelected)
        .catch((e) => setError(e.message));
  }, [selectedId, request]);
  async function review(decision: ReviewInput['decision']) {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await request(`cleanups/${selected.id}/review`, { decision, reason });
      await load();
      if (decision === 'reject') {
        setSelectedId(null);
        setSelected(null);
      } else {
        setSelected(await request<CleanupDetail>(`cleanups/${selected.id}`));
      }
      setReason('');
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Entscheidung nicht gespeichert.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function login() {
    if (!client) {
      setError('Bitte zuerst die Supabase-Umgebung einrichten.');
      return;
    }
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
  }
  const pending = items.filter((c) =>
    ['hazard_review', 'pending_review', 'needs_info'].includes(c.status),
  );
  return (
    <main>
      <header>
        <div className="brand">
          clean streets<span>.</span>
        </div>
        <div>Prüfung & Community</div>
      </header>
      {demo && (
        <div className="banner">
          Lokale Vorschau mit Beispieldaten. Das Bildmodell ist noch nicht
          verbunden. Die Rollenwahl ist ausschließlich im Entwicklungsmodus
          verfügbar.
        </div>
      )}
      <div className="eyebrow">GEMEINSAM VERANTWORTUNG ÜBERNEHMEN</div>
      <h1>
        Ein zweiter Blick.
        <br />
        Ein bestätigter Unterschied.
      </h1>
      <p>
        Prüfe Fundstellen und vollständige Nachweise unabhängig von den
        beteiligten Personen.
      </p>
      <div className="metrics">
        <div>
          <strong>{pending.length}</strong>
          <span>offene Vorgänge</span>
        </div>
        <div>
          <strong>{items.filter((c) => c.status === 'approved').length}</strong>
          <span>bestätigte saubere Orte</span>
        </div>
      </div>
      {demo && (
        <div className="toolbar">
          <label>
            Vorschau-Rolle
            <select
              value={actor}
              onChange={(event) => setActor(event.target.value)}
            >
              <option value="reviewer">Unabhängige Prüfung</option>
              <option value="yassir">Yassir</option>
              <option value="yannick">Yannick</option>
              <option value="guest">Gast</option>
            </select>
          </label>
          <button className="secondary" onClick={() => void load()}>
            Aktualisieren
          </button>
          <a href="http://localhost:8081">Zur mobilen Vorschau</a>
        </div>
      )}
      {!demo && !viewer && (
        <div className="card login">
          <h2>Reviewer-Anmeldung</h2>
          <label>
            E-Mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Passwort
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button onClick={() => void login()}>Anmelden</button>
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <div className="layout">
        <aside className="list" aria-label="Prüfvorgänge">
          {pending.length ? (
            pending.map((c) => (
              <button
                key={c.id}
                className={`item ${selectedId === c.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(c.id)}
              >
                <span className="status">{statusLabels[c.status]}</span>
                <h2>{c.title}</h2>
                <small>{c.participantCount} Teilnahmen</small>
              </button>
            ))
          ) : (
            <div className="card empty">Aktuell keine offenen Prüfungen.</div>
          )}
        </aside>
        <section className="card">
          {selected ? (
            <>
              <span className="status">{statusLabels[selected.status]}</span>
              <h2>{selected.title}</h2>
              <p>{selected.description}</p>
              {selected.canReview ? (
                <>
                  <div className="photos">
                    <Photo
                      url={selected.beforePhotoUrl}
                      actor={actor}
                      token={session?.access_token}
                      label="Vorher-Foto"
                    />
                    <Photo
                      url={selected.afterPhotoUrl}
                      actor={actor}
                      token={session?.access_token}
                      label="Nachher-Foto"
                    />
                  </div>
                  {selected.analysis && (
                    <div className="note">
                      <strong>Hinweis der Bildprüfung</strong>
                      <p>{selected.analysis.explanation}</p>
                      <small>
                        {selected.analysis.source === 'unconfigured'
                          ? 'Kein Modellresultat verfügbar'
                          : `Modellversion: ${selected.analysis.modelVersion}`}
                      </small>
                    </div>
                  )}
                  {selected.disposalNote && (
                    <div className="note">
                      <strong>Entsorgungsnotiz</strong>
                      <p>{selected.disposalNote}</p>
                    </div>
                  )}
                  {selected.submissionAnalysis && (
                    <div className="note">
                      <strong>Hinweis zum Nachher-Foto</strong>
                      <p>{selected.submissionAnalysis.explanation}</p>
                      <small>
                        {selected.submissionAnalysis.source === 'unconfigured'
                          ? 'Menschliche Bewertung erforderlich'
                          : `Modellversion: ${selected.submissionAnalysis.modelVersion}`}
                      </small>
                    </div>
                  )}
                  {selected.reviewReason && (
                    <p>Letzte Rückmeldung: {selected.reviewReason}</p>
                  )}
                  <label>
                    Begründung oder Rückfrage
                    <textarea
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Beschreibe deine Entscheidung nachvollziehbar."
                    />
                  </label>
                  <div className="actions">
                    {selected.status === 'hazard_review' && (
                      <button
                        disabled={busy || reason.trim().length < 5}
                        onClick={() => void review('release_report')}
                      >
                        Zum Mitmachen freigeben
                      </button>
                    )}
                    {selected.status === 'pending_review' && (
                      <>
                        <button
                          disabled={busy || reason.trim().length < 5}
                          onClick={() => void review('approve')}
                        >
                          Sammlung bestätigen
                        </button>
                        <button
                          className="secondary"
                          disabled={busy || reason.trim().length < 5}
                          onClick={() => void review('needs_info')}
                        >
                          Rückfrage stellen
                        </button>
                      </>
                    )}
                    {['hazard_review', 'pending_review'].includes(
                      selected.status,
                    ) && (
                      <button
                        className="secondary"
                        disabled={busy || reason.trim().length < 5}
                        onClick={() => void review('reject')}
                      >
                        Ablehnen
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="note">
                  Du darfst diesen Vorgang nicht prüfen. Reporter und
                  Teilnehmende sind auch mit Reviewer-Rolle ausgeschlossen.
                </div>
              )}
            </>
          ) : (
            <div className="empty">
              <h2>Wähle einen Vorgang aus.</h2>
              <p>
                Fotos und persönliche Nachweise sind nur für berechtigte Konten
                sichtbar.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
