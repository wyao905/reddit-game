import { useEffect, useRef, useState } from 'react';
import { practiceBuffs } from '../shared/practice-buffs.js';
import type {
  PracticeAction,
  PracticeBuffId,
  PracticeLoadout,
  PracticeMainHand,
  PracticeRun,
  PracticeSecondaryHand,
} from '../shared/practice.js';
import type { BattlefieldControl } from './practice-battlefield.js';
import { EquipmentSprite } from './equipment-icon.js';

const names = { mara: 'Mara', oren: 'Oren', tavi: 'Tavi' } as const;
const startingLoadout: PracticeLoadout[] = [
  { memberId: 'mara', mainHand: 'wooden-short-sword', secondary: 'cask-lid-buckler' },
  { memberId: 'oren', mainHand: 'wooden-longsword', secondary: null },
  { memberId: 'tavi', mainHand: 'gnarled-branch', secondary: 'chicken-bones' },
];
const mainChoices: Array<{ id: PracticeMainHand; label: string }> = [
  { id: null, label: 'Punch' },
  { id: 'wooden-short-sword', label: 'Stab' },
  { id: 'wooden-longsword', label: 'Slice' },
  { id: 'gnarled-branch', label: 'Heal' },
];
const secondaryChoices: Array<{ id: PracticeSecondaryHand; label: string }> = [
  { id: null, label: 'Empty' },
  { id: 'cask-lid-buckler', label: 'Taunt' },
  { id: 'chicken-bones', label: 'Magic' },
];

export function PracticeScreen({ onBack }: { onBack: () => void }) {
  const [loadout, setLoadout] = useState<PracticeLoadout[]>(startingLoadout);
  const [run, setRun] = useState<PracticeRun>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [playbackDone, setPlaybackDone] = useState(false);
  const [recent, setRecent] = useState<PracticeAction[]>([]);
  const battlefieldElement = useRef<HTMLDivElement>(null);
  const battlefield = useRef<BattlefieldControl | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/practice/current').then(async (response) => {
      if (response.status === 404) return;
      const body = await readRun(response);
      if (active) setRun(body);
    }).catch((requestError: unknown) => {
      if (active) setError(message(requestError));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!run || !battlefieldElement.current) return;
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
  }, [run?.id, run?.version]);

  function changeLoadout(memberId: PracticeLoadout['memberId'], slot: 'mainHand' | 'secondary', value: PracticeMainHand | PracticeSecondaryHand) {
    setLoadout((current) => current.map((entry) => {
      if (entry.memberId !== memberId) return entry;
      if (slot === 'mainHand') {
        const mainHand = value as PracticeMainHand;
        return { ...entry, mainHand, secondary: mainHand === 'wooden-longsword' ? null : entry.secondary };
      }
      return { ...entry, secondary: value as PracticeSecondaryHand };
    }));
  }

  async function start(): Promise<void> {
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/practice/start', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ loadout }),
      });
      setRun(await readRun(response));
    } catch (requestError) {
      setError(message(requestError));
    } finally { setLoading(false); }
  }

  async function choose(buffId: PracticeBuffId): Promise<void> {
    if (!run) return;
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch('/api/practice/choose', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ runId: run.id, version: run.version, buffId }),
      });
      setRun(await readRun(response));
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
      {!run ? (
        <section className="practice-setup">
          <h2>Choose practice weapons</h2>
          <div className="practice-loadouts">
            {loadout.map((member) => (
              <div className="practice-loadout" key={member.memberId}>
                <h3>{names[member.memberId]}</h3>
                <div className="practice-slot-label">Main: {mainChoices.find((choice) => choice.id === member.mainHand)?.label}</div>
                <div className="practice-item-choices" role="group" aria-label={`${names[member.memberId]} main hand`}>
                  {mainChoices.map((choice) => <button
                    aria-label={`${names[member.memberId]} main: ${choice.label}`}
                    aria-pressed={member.mainHand === choice.id}
                    className={member.mainHand === choice.id ? 'selected' : ''}
                    key={choice.id ?? 'unarmed'}
                    onClick={() => changeLoadout(member.memberId, 'mainHand', choice.id)}
                    title={choice.label}
                    type="button"
                  >{choice.id ? <EquipmentSprite definitionId={choice.id} /> : <span aria-hidden="true">P</span>}</button>)}
                </div>
                <div className="practice-slot-label">Secondary: {secondaryChoices.find((choice) => choice.id === member.secondary)?.label}</div>
                <div className="practice-item-choices" role="group" aria-label={`${names[member.memberId]} secondary hand`}>
                  {secondaryChoices.map((choice) => <button
                    aria-label={`${names[member.memberId]} secondary: ${choice.label}`}
                    aria-pressed={member.secondary === choice.id}
                    className={member.secondary === choice.id ? 'selected' : ''}
                    disabled={member.mainHand === 'wooden-longsword'}
                    key={choice.id ?? 'empty'}
                    onClick={() => changeLoadout(member.memberId, 'secondary', choice.id)}
                    title={choice.label}
                    type="button"
                  >{choice.id ? <EquipmentSprite definitionId={choice.id} /> : <span aria-hidden="true">—</span>}</button>)}
                </div>
              </div>
            ))}
          </div>
          <button disabled={loading} onClick={() => void start()} type="button">{loading ? 'Loading…' : 'Start practice run'}</button>
        </section>
      ) : (
        <>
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
              <button disabled={loading} onClick={() => setRun(undefined)} type="button">New practice run</button>
            </section>
          )}
        </>
      )}
    </main>
  );
}

async function readRun(response: Response): Promise<PracticeRun> {
  const body = await response.json() as PracticeRun | { message: string };
  if (!response.ok || 'message' in body) {
    throw new Error('message' in body ? body.message : 'Practice request failed.');
  }
  return body;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Practice run failed.';
}
