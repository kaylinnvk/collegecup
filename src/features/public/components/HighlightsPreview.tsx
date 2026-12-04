import { highlights } from '../data/highlights';
import { HighlightGrid } from './HighlightGrid';

const PREVIEW_COUNT = 6;

export function HighlightsPreview() {
  return <HighlightGrid items={highlights.slice(0, PREVIEW_COUNT)} />;
}
