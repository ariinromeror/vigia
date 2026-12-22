import { useCallback, useEffect, useState } from 'react';
import { backgroundInit } from '../../api/background-init.ts';
import { askExplanation, readExplanation, type ExplanationAnswer } from '../../api/explanation.ts';

const POLL_MS = 15_000;

/**
 * The AI explanation of one problem in one language. While it is pending the page asks again
 * every 15 seconds (the worker sweeps each minute). `ask` queues it in a language not yet made.
 */
export function useExplanation(problemId: string, lang: string) {
  const [answer, setAnswer] = useState<ExplanationAnswer | null>(null);
  const [failed, setFailed] = useState(false);
  const waiting = answer?.status === 'pending';

  useEffect(() => {
    let active = true;
    setAnswer(null);
    setFailed(false);
    readExplanation(problemId, lang)
      .then((body) => {
        if (active) setAnswer(body);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [problemId, lang]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      readExplanation(problemId, lang, backgroundInit(true)).then(setAnswer, () => undefined);
    }, POLL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [waiting, problemId, lang]);

  const ask = useCallback(() => {
    askExplanation(problemId, lang).then(setAnswer, () => {
      setFailed(true);
    });
  }, [problemId, lang]);

  return { answer, failed, ask };
}
