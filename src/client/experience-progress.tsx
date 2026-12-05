import { useEffect, useState } from 'react';
import { experienceToNextLevel, type ExperienceResult } from '../shared/experience.js';

interface ExperiencePosition { level: number; experience: number }
interface ExperienceSegment { level: number; from: number; to: number }

export function experienceAnimationSegments(result: ExperienceResult): ExperienceSegment[] {
  if (result.experienceBefore === undefined) return [];
  const segments: ExperienceSegment[] = [];
  let level = result.levelBefore;
  let experience = result.experienceBefore;
  let remaining = result.applied;

  while (remaining > 0) {
    const required = experienceToNextLevel(level);
    if (required === null) break;
    const gained = Math.min(remaining, required - experience);
    segments.push({ level, from: experience, to: experience + gained });
    remaining -= gained;
    experience += gained;
    if (experience === required) {
      level += 1;
      experience = 0;
    }
  }
  return segments;
}

export function ExperienceProgress({ result }: { result: ExperienceResult }) {
  const finalPosition = { level: result.levelAfter, experience: result.experienceIntoLevel };
  const [display, setDisplay] = useState<ExperiencePosition>(() => ({
    level: result.experienceBefore === undefined ? result.levelAfter : result.levelBefore,
    experience: result.experienceBefore ?? result.experienceIntoLevel,
  }));

  useEffect(() => {
    const segments = experienceAnimationSegments(result);
    if (segments.length === 0 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(finalPosition);
      return;
    }

    setDisplay({ level: result.levelBefore, experience: result.experienceBefore! });
    let cancelled = false;
    let frame = 0;
    let timeout = 0;
    let index = 0;
    const duration = Math.max(240, Math.min(800, 2400 / segments.length));

    const playSegment = () => {
      const segment = segments[index]!;
      const started = performance.now();
      const tick = (now: number) => {
        if (cancelled) return;
        const fraction = Math.min(1, (now - started) / duration);
        setDisplay({
          level: segment.level,
          experience: Math.round(segment.from + (segment.to - segment.from) * fraction),
        });
        if (fraction < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          timeout = window.setTimeout(() => {
            index += 1;
            if (index === segments.length) {
              setDisplay(finalPosition);
            } else {
              setDisplay({ level: segments[index]!.level, experience: segments[index]!.from });
              timeout = window.setTimeout(playSegment, 120);
            }
          }, 160);
        }
      };
      frame = requestAnimationFrame(tick);
    };
    timeout = window.setTimeout(playSegment, 80);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [result.applied, result.experienceBefore, result.experienceIntoLevel, result.levelBefore, result.levelAfter]);

  const required = experienceToNextLevel(display.level);
  const percentage = required === null ? 100 : Math.min(100, 100 * display.experience / required);

  return <div className="experience-progress">
    <p className="experience-earned">
      +{result.applied} XP from defeated enemies
      {result.applied < result.earned && ' (level cap reached)'}
      {result.levelAfter > result.levelBefore && ' · Level up!'}
    </p>
    <div className="experience-levels">
      <strong>Lv. {display.level}</strong>
      <strong>{required === null ? '' : `Lv. ${display.level + 1}`}</strong>
    </div>
    <div className="experience-track" role="progressbar" aria-label="Squad experience"
      aria-valuemin={0} aria-valuemax={required ?? 100}
      aria-valuenow={required === null ? 100 : display.experience}>
      <div className="experience-fill" style={{ width: `${percentage}%` }} />
    </div>
    <p className="experience-count">{required === null ? 'Max level' : `${display.experience}/${required}`}</p>
  </div>;
}
