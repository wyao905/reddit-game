import { useEffect, useRef, useState } from 'react';
import { practiceBuffs } from '../shared/practice-buffs.js';
import type {
  PracticeAction,
  PracticeBuffId,
  PracticeRun,
} from '../shared/practice.js';
import type { BattlefieldControl } from './practice-battlefield.js';

export function PracticeScreen({ initialRun, onBack, onPrepare }: {
  initialRun: PracticeRun;
  onBack: () => void;
  onPrepare: () => void;
}) {
  const [run, setRun] = useState(initialRun);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [playbackDone, setPlaybackDone] = useState(false);
  const [recent, setRecent] = useState<PracticeAction[]>([]);
  const battlefieldElement = useRef<HTMLDivElement>(null);
  const battlefield = useRef<BattlefieldControl | null>(null);

  useEffect(() => {
    if (!battlefieldElement.current) return;
    let active = true;
    setPlaybackDone(false);
    setRecent([]);
    void import('./practice-battlefield.js').then(({ mountPracticeBattlefield }) =>
      mountPracticeBattlefield(battlefieldElement.current!, run.fight,
        (action) => { if (active) setRecent((current) => [...current.slice(-3), action]); },
        () => { if (active) setPlaybackDone(true); }
      )
    ).then((control) => {
      if (active) battlefield.current = control;
      else control.destroy();
    }).catch((mountError: unknown) => {
      if (active) setError(message(mountError));
    });
    return () => {
      active = false;
      battlefield.current?.destroy();
      battlefield.current = null;
    };
  }, [run.id, run.version]);

  async function choose(buffId: PracticeBuffId): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/practice/choose', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ runId: run.id, version: run.version, buffId }),
      });
      setRun(await readPracticeRun(response));
    } catch (requestError) {
      setError(message(requestError));
    } finally { setLoading(false); }
  }

  return (
    <main className="game-shell practice-screen">
      <header>
        <div><p className="eyebrow">Practice run</p><h1>Auto combat</h1></div>
        <button disabled={loading} onClick={onBack} type="button">Back</button>
      </header>
      <p className="practice-note">Three short fights. Your squad and rewards are unchanged.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="practice-status">
        <strong>Fight {run.fight.number} / 3 · {run.fight.name}</strong>
        <span>{Object.entries(run.buffs).map(([id, rank]) => `${practiceBuffs[id as PracticeBuffId].name} ${rank}`).join(' · ') || 'No buffs yet'}</span>
      </div>
      <div className="practice-battlefield" ref={battlefieldElement} aria-label="Animated practice battlefield" />
      <div className="practice-playback-controls">
        <span>{playbackDone ? `${run.fight.result.toUpperCase()} · ${(run.fight.duration / 1000).toFixed(1)}s` : 'Combat in progress…'}</span>
        {!playbackDone && <button onClick={() => battlefield.current?.skip()} type="button">Skip animation</button>}
      </div>
      <ol className="practice-log" aria-live="polite">
        {recent.map((action, index) => <li key={`${action.at}-${index}`}>
          {action.actorId.startsWith('buff-') ? action.label : run.fight.units.find((unit) => unit.id === action.actorId)?.name ?? action.label}
          {' → '}{run.fight.units.find((unit) => unit.id === action.targetId)?.name ?? action.targetId}
          {action.effect === 'taunt' ? ': taunt' : `: ${action.effect === 'heal' ? '+' : '-'}${action.amount}`}
        </li>)}
      </ol>
      {playbackDone && run.phase === 'choose' && (
        <section className="practice-upgrades">
          <h2>Choose one upgrade</h2>
          <div className="practice-upgrade-grid">
            {run.offers.map((id) => {
              const rank = (run.buffs[id] ?? 0) + 1;
              return <button disabled={loading} key={id} onClick={() => void choose(id)} type="button">
                <strong>{practiceBuffs[id].name} · Rank {rank}</strong>
                <span>{practiceBuffs[id].description(rank)}</span>
              </button>;
            })}
          </div>
        </section>
      )}
      {playbackDone && run.phase === 'complete' && (
        <section className="practice-complete">
          <h2>{run.fight.result === 'victory' ? 'Practice complete' : run.fight.result === 'timeout' ? 'Time ran out' : 'Squad defeated'}</h2>
          <p>No rewards or saved equipment changed.</p>
          <button disabled={loading} onClick={onPrepare} type="button">Prepare another run</button>
        </section>
      )}
    </main>
  );
}

export async function readPracticeRun(response: Response): Promise<PracticeRun> {
  const body = await response.json() as PracticeRun | { message: string };
  if (!response.ok || 'message' in body) {
    throw new Error('message' in body ? body.message : 'Practice request failed.');
  }
  return body;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Practice run failed.';
}
