import { localizeWithFallback } from '../../../api';

export const floorplanText = (key: string, fallback: string): string => localizeWithFallback(`floor.plan.editor.${key}`, fallback);
