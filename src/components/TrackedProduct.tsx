import { useEffect, useRef, useState, type ReactNode } from 'react';
import { analytics, getRecommendationCandidate } from '@/services/analyticsService';

type Props = { id: string; recommendationId?: string | null; source?: string; position?: number; recommendation?: boolean; className?: string; children: ReactNode };
export default function TrackedProduct({ id, recommendationId, source = 'discovery', position = 0, recommendation = false, className, children }: Props) {
  const element = useRef<HTMLDivElement>(null), recorded = useRef(false);
  const [candidate, setCandidate] = useState(() => recommendation ? getRecommendationCandidate(id) : null);
  const batch = recommendationId || candidate?.id, lane = recommendationId ? source : candidate?.source || source;
  useEffect(() => {
    if (!recommendation) return;
    const update = () => setCandidate(getRecommendationCandidate(id));
    update(); window.addEventListener('myplug:recommendation-context', update);
    return () => window.removeEventListener('myplug:recommendation-context', update);
  }, [id, recommendation]);
  useEffect(() => {
    recorded.current = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!element.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (timer) clearTimeout(timer);
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5) && !recorded.current) {
        timer = setTimeout(() => {
          if (document.visibilityState !== 'visible') return;
          recorded.current = true;
          if (batch) analytics.trackRecommendationImpression(id, batch, lane, position);
          else if (!recommendation) analytics.trackProductImpression(id);
        }, 500);
      }
    }, { threshold: [0, 0.5] });
    observer.observe(element.current);
    return () => { observer.disconnect(); if (timer) clearTimeout(timer); };
  }, [id, batch, lane, position, recommendation]);
  return <div ref={element} className={className}>{children}</div>;
}
